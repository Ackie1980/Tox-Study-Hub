-- Update the handle_new_user function to automatically assign admin role to @qbdgroup.com emails
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
declare
  user_role app_role;
begin
  -- Insert profile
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