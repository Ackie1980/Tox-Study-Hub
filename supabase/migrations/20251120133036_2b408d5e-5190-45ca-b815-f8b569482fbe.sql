-- Create groups table
CREATE TABLE public.groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Create user_groups junction table
CREATE TABLE public.user_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  created_at timestamp with time zone DEFAULT now(),
  UNIQUE(user_id, group_id)
);

-- Create permissions table
CREATE TABLE public.permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  resource text NOT NULL,
  action text NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);

-- Create role_permissions table
CREATE TABLE public.role_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role app_role NOT NULL,
  permission_id uuid NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  created_at timestamp with time zone DEFAULT now(),
  UNIQUE(role, permission_id)
);

-- Create group_permissions table
CREATE TABLE public.group_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  created_at timestamp with time zone DEFAULT now(),
  UNIQUE(group_id, permission_id)
);

-- Enable RLS
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_permissions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for groups
CREATE POLICY "Admins can manage groups"
  ON public.groups
  FOR ALL
  USING (has_role(auth.uid(), 'admin'));

-- RLS Policies for user_groups
CREATE POLICY "Admins can manage user groups"
  ON public.user_groups
  FOR ALL
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can view their own groups"
  ON public.user_groups
  FOR SELECT
  USING (auth.uid() = user_id);

-- RLS Policies for permissions
CREATE POLICY "Admins can manage permissions"
  ON public.permissions
  FOR ALL
  USING (has_role(auth.uid(), 'admin'));

-- RLS Policies for role_permissions
CREATE POLICY "Admins can manage role permissions"
  ON public.role_permissions
  FOR ALL
  USING (has_role(auth.uid(), 'admin'));

-- RLS Policies for group_permissions
CREATE POLICY "Admins can manage group permissions"
  ON public.group_permissions
  FOR ALL
  USING (has_role(auth.uid(), 'admin'));

-- Add trigger for groups updated_at
CREATE TRIGGER update_groups_updated_at
  BEFORE UPDATE ON public.groups
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Insert default permissions
INSERT INTO public.permissions (name, description, resource, action) VALUES
  ('view_dashboard', 'View dashboard and analytics', 'dashboard', 'view'),
  ('manage_projects', 'Create, edit, and delete projects', 'projects', 'manage'),
  ('view_projects', 'View projects', 'projects', 'view'),
  ('manage_team', 'Manage team members', 'team', 'manage'),
  ('view_team', 'View team members', 'team', 'view'),
  ('submit_documents', 'Submit documents via client portal', 'documents', 'submit'),
  ('manage_users', 'Manage user accounts and roles', 'users', 'manage'),
  ('manage_groups', 'Manage groups and permissions', 'groups', 'manage'),
  ('manage_settings', 'Access system settings', 'settings', 'manage');