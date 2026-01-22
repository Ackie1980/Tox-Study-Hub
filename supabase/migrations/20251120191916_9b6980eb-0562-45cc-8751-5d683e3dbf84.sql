-- Create companies table
CREATE TABLE public.companies (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS on companies
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

-- Add company_id to profiles
ALTER TABLE public.profiles ADD COLUMN company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL;

-- Add company_id to document_submissions
ALTER TABLE public.document_submissions ADD COLUMN company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;

-- Create index for better performance
CREATE INDEX idx_profiles_company_id ON public.profiles(company_id);
CREATE INDEX idx_document_submissions_company_id ON public.document_submissions(company_id);

-- RLS policies for companies table
CREATE POLICY "Admins can manage all companies"
ON public.companies
FOR ALL
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can view their own company"
ON public.companies
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.user_id = auth.uid()
    AND profiles.company_id = companies.id
  )
);

-- Update profiles RLS to include company filtering for clients
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile"
ON public.profiles
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Clients can view profiles in their company"
ON public.profiles
FOR SELECT
USING (
  has_role(auth.uid(), 'client') AND
  company_id IN (
    SELECT company_id FROM public.profiles WHERE user_id = auth.uid()
  )
);

-- Update document_submissions RLS policies
DROP POLICY IF EXISTS "Users can view their own submissions" ON public.document_submissions;
CREATE POLICY "Users can view their own submissions"
ON public.document_submissions
FOR SELECT
USING (
  auth.uid() = user_id OR 
  (
    has_role(auth.uid(), 'client') AND
    company_id IN (
      SELECT company_id FROM public.profiles WHERE user_id = auth.uid()
    )
  )
);

DROP POLICY IF EXISTS "Users can create their own submissions" ON public.document_submissions;
CREATE POLICY "Users can create their own submissions"
ON public.document_submissions
FOR INSERT
WITH CHECK (
  auth.uid() = user_id AND
  (
    company_id IS NULL OR
    company_id IN (
      SELECT company_id FROM public.profiles WHERE user_id = auth.uid()
    )
  )
);

DROP POLICY IF EXISTS "Users can update their own submissions" ON public.document_submissions;
CREATE POLICY "Users can update their own submissions"
ON public.document_submissions
FOR UPDATE
USING (
  auth.uid() = user_id OR
  (
    has_role(auth.uid(), 'client') AND
    company_id IN (
      SELECT company_id FROM public.profiles WHERE user_id = auth.uid()
    )
  )
);

-- Trigger to auto-set company_id on document submission
CREATE OR REPLACE FUNCTION public.set_document_company()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  -- Auto-set company_id from user's profile
  SELECT company_id INTO NEW.company_id
  FROM public.profiles
  WHERE user_id = NEW.user_id;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_document_company_trigger
BEFORE INSERT ON public.document_submissions
FOR EACH ROW
EXECUTE FUNCTION public.set_document_company();

-- Update handle_new_user to support company assignment
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
declare
  user_role app_role;
begin
  -- Insert profile (company_id will be set later by admin)
  insert into public.profiles (user_id, email)
  values (new.id, new.email);
  
  -- Determine role based on email domain
  if new.email like '%@qbdgroup.com' then
    user_role := 'admin';
  else
    user_role := 'client';
  end if;
  
  -- Assign role
  insert into public.user_roles (user_id, role)
  values (new.id, user_role);
  
  return new;
end;
$function$;