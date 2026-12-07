export const FREE_TRIAL_REPORTS = 1;
export type TrialStatus = "available" | "used" | "blocked" | "released";
export const TRIAL_USED_MESSAGE =
  "Você já fez um teste gratuito de emissão com este e-mail. Fale com Wallace Moura para liberar um novo acesso.";
export const TRIAL_BLOCKED_MESSAGE =
  "O acesso deste e-mail foi encerrado pela administração. Fale com Wallace Moura para consultar a liberação.";

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

/** The administrator's decision always wins; without one, each e-mail gets a single free report. */
export function trialStatus(override: string | null | undefined, reportsIssued: number): TrialStatus {
  if (override === "released") return "released";
  if (override === "blocked") return "blocked";
  return reportsIssued >= FREE_TRIAL_REPORTS ? "used" : "available";
}

export function trialAllows(status: TrialStatus) {
  return status === "available" || status === "released";
}

export function trialMessage(status: TrialStatus) {
  return status === "used" ? TRIAL_USED_MESSAGE : status === "blocked" ? TRIAL_BLOCKED_MESSAGE : "";
}
