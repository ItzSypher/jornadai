export type CampaignStatus = "upcoming" | "active" | "expired";

export function campaignStatus(startsAt: string, endsAt: string, now = Date.now()): CampaignStatus {
  const start = Date.parse(startsAt);
  const end = Date.parse(endsAt);
  if (now < start) return "upcoming";
  if (now >= end) return "expired";
  return "active";
}

export function campaignRemaining(endsAt: string, now = Date.now()) {
  const remaining = Math.max(0, Date.parse(endsAt) - now);
  const totalMinutes = Math.ceil(remaining / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${String(minutes).padStart(2, "0")}min`;
}
