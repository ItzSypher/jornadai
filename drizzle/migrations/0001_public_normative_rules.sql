GRANT SELECT ON public.labor_rules TO anon;
CREATE POLICY public_rule_read ON public.labor_rules FOR SELECT TO anon USING(true);