-- Add new roles to the app_role enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'user';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'customer_admin';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'superuser';