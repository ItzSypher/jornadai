CREATE TABLE public.trial_access (
  email text PRIMARY KEY CHECK (email <> '' AND email = lower(btrim(email))),
  status text NOT NULL CHECK (status IN ('released', 'blocked')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trial_access TO authenticated;
GRANT ALL ON public.trial_access TO service_role;
ALTER TABLE public.trial_access ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage trial access" ON public.trial_access
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));