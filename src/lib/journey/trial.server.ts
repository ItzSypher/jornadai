import { normalizeCnpj, normalizeEmail, trialStatus, type TrialStatus } from "./trial";

/** Privileged lookup: returns only the trial status, never customer records. */
export async function lookupTrial(rawEmail: string, rawCnpj = ""): Promise<TrialStatus> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const email = normalizeEmail(rawEmail);
  const cnpj = normalizeCnpj(rawCnpj);
  const [override, reports, companyReports] = await Promise.all([
    supabaseAdmin.from("trial_access").select("status").eq("email", email).maybeSingle(),
    supabaseAdmin
      .from("simulations")
      .select("id", { head: true, count: "exact" })
      .eq("report_generated", true)
      .ilike("email", email.replace(/[\\%_]/g, "\\$&")),
    cnpj.length === 14
      ? supabaseAdmin.from("simulations").select("id", { head: true, count: "exact" })
          .eq("report_generated", true).eq("cnpj", cnpj)
      : Promise.resolve({ count: 0, error: null }),
  ]);
  if (override.error || reports.error || companyReports.error)
    throw new Error("Não foi possível conferir o teste gratuito. Tente novamente.");
  return trialStatus(override.data?.status, reports.count ?? 0, companyReports.count ?? 0);
}
