import { toMinutes } from "./calculator";
import type { Planner } from "./model";

export const operatingModes = {
  regular: "Horário definido",
  integral: "Dia todo / manhã e tarde",
  overnight: "Turno noturno / atravessa a meia-noite",
  "24h": "24 horas / sem fechamento",
} as const;

export function businessWindow(p: Planner, day: number) {
  if (p.operatingMode === "24h") return { open: 0, close: 1440 };
  const business = p.dailyBusiness.find((item) => item.day === day);
  const open = toMinutes(business?.open ?? p.opening);
  let close = toMinutes(business?.close ?? p.closing);
  if (close < open) close += 1440;
  return { open, close };
}

export function businessLabel(p: Planner) {
  return p.operatingMode === "24h"
    ? operatingModes[p.operatingMode]
    : `${operatingModes[p.operatingMode]} | ${p.opening} - ${p.closing}`;
}