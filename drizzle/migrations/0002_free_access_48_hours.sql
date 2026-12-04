ALTER TABLE public.app_settings
  ADD COLUMN free_access_starts_at timestamptz,
  ADD COLUMN free_access_ends_at timestamptz;

UPDATE public.app_settings
SET free_access_starts_at = now(),
    free_access_ends_at = now() + interval '48 hours'
WHERE id = 1;

ALTER TABLE public.app_settings
  ALTER COLUMN free_access_starts_at SET NOT NULL,
  ALTER COLUMN free_access_ends_at SET NOT NULL;

ALTER TABLE public.app_settings
  ADD CONSTRAINT app_settings_free_access_window CHECK (free_access_ends_at > free_access_starts_at);