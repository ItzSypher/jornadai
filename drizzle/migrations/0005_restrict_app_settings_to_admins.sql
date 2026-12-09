DROP POLICY settings_public ON public.app_settings;

CREATE POLICY settings_admin_select
ON public.app_settings
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

REVOKE SELECT ON public.app_settings FROM anon;