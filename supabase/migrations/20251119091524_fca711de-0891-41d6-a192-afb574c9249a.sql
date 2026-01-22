-- Create enum for user roles
create type public.app_role as enum ('admin', 'client');

-- Create user_roles table
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role app_role not null,
  created_at timestamp with time zone default now(),
  unique (user_id, role)
);

-- Enable RLS
alter table public.user_roles enable row level security;

-- Create security definer function to check roles
create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = _user_id
      and role = _role
  )
$$;

-- RLS policies for user_roles
create policy "Users can view their own roles"
  on public.user_roles
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Admins can view all roles"
  on public.user_roles
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create policy "Admins can insert roles"
  on public.user_roles
  for insert
  to authenticated
  with check (public.has_role(auth.uid(), 'admin'));

create policy "Admins can update roles"
  on public.user_roles
  for update
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create policy "Admins can delete roles"
  on public.user_roles
  for delete
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

-- Create profiles table
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  email text,
  full_name text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Enable RLS
alter table public.profiles enable row level security;

-- RLS policies for profiles
create policy "Users can view their own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Admins can view all profiles"
  on public.profiles
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = user_id);

-- Create document_submissions table
create table public.document_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  project_name text not null,
  document_type text not null,
  file_path text not null,
  status text default 'pending',
  notes text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Enable RLS
alter table public.document_submissions enable row level security;

-- RLS policies for document_submissions
create policy "Users can view their own submissions"
  on public.document_submissions
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Admins can view all submissions"
  on public.document_submissions
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create policy "Users can create their own submissions"
  on public.document_submissions
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own submissions"
  on public.document_submissions
  for update
  to authenticated
  using (auth.uid() = user_id);

create policy "Admins can update all submissions"
  on public.document_submissions
  for update
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

-- Function to handle new user creation
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id, email)
  values (new.id, new.email);
  
  -- Default new users to 'client' role
  insert into public.user_roles (user_id, role)
  values (new.id, 'client');
  
  return new;
end;
$$;

-- Trigger for new user creation
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Function to update updated_at timestamp
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Triggers for updated_at
create trigger set_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

create trigger set_updated_at
  before update on public.document_submissions
  for each row execute function public.handle_updated_at();

-- Create storage bucket for client documents
insert into storage.buckets (id, name, public)
values ('client-documents', 'client-documents', false)
on conflict (id) do nothing;

-- Storage policies for client-documents bucket
create policy "Users can upload their own documents"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'client-documents' 
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can view their own documents"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'client-documents'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Admins can view all documents"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'client-documents'
    and public.has_role(auth.uid(), 'admin')
  );

create policy "Admins can delete documents"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'client-documents'
    and public.has_role(auth.uid(), 'admin')
  );