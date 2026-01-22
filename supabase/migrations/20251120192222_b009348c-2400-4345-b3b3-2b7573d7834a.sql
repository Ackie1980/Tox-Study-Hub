-- Create security definer function to get user's company_id
CREATE OR REPLACE FUNCTION public.get_user_company_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT company_id
  FROM public.profiles
  WHERE user_id = _user_id
$$;

-- Drop the problematic policy and recreate it correctly
DROP POLICY IF EXISTS "Clients can view profiles in their company" ON public.profiles;

CREATE POLICY "Clients can view profiles in their company"
ON public.profiles
FOR SELECT
USING (
  has_role(auth.uid(), 'client') AND
  company_id = get_user_company_id(auth.uid()) AND
  company_id IS NOT NULL
);

-- Fix the companies policy as well
DROP POLICY IF EXISTS "Users can view their own company" ON public.companies;

CREATE POLICY "Users can view their own company"
ON public.companies
FOR SELECT
USING (
  id = get_user_company_id(auth.uid())
);

-- Fix document_submissions policies
DROP POLICY IF EXISTS "Users can view their own submissions" ON public.document_submissions;

CREATE POLICY "Users can view their own submissions"
ON public.document_submissions
FOR SELECT
USING (
  auth.uid() = user_id OR 
  (
    has_role(auth.uid(), 'client') AND
    company_id = get_user_company_id(auth.uid()) AND
    company_id IS NOT NULL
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
    company_id = get_user_company_id(auth.uid()) AND
    company_id IS NOT NULL
  )
);