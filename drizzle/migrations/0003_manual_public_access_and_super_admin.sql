ALTER TABLE public.app_settings ADD COLUMN public_access_enabled boolean NOT NULL DEFAULT true;
COMMENT ON COLUMN public.app_settings.free_access_starts_at IS 'DEPRECATED: replaced by public_access_enabled for manual access control';
COMMENT ON COLUMN public.app_settings.free_access_ends_at IS 'DEPRECATED: replaced by public_access_enabled for manual access control';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'super_admin';
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND (role = _role OR (role::text = 'super_admin' AND _role::text = 'admin'))) $$;