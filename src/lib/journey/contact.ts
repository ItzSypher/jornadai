import type { Planner } from "./model";
import { businessLabel } from "./business";
import { rosterNames } from "./roster";

export const WALLACE_WHATSAPP = "5521966888862";

export function wallaceContactUrl(message: string) {
  return `https://wa.me/${WALLACE_WHATSAPP}?text=${encodeURIComponent(message)}`;
}

export function wallaceJourneyUrl(p: Planner, simulationId: string) {
  const greeting = p.responsible.trim()
    ? `Olá, Wallace Moura! Sou ${p.responsible.trim()}.`
    : "Olá, Wallace Moura!";
  const model = p.restMode === "weekly"
    ? "Escala 5x2 com rodízio semanal"
    : "Escala 5x2 com folgas fixas distribuídas";
  const message = [
    greeting,
    "Acabei de gerar meu relatório no JORNADAI e gostaria de revisar a jornada com você.",
    "",
    `Empresa: ${p.company.trim() || "Não informada"}`,
    `Modelo: ${model}`,
    `Jornada contratual: ${p.hours}h semanais por funcionário`,
    `Funcionamento: ${businessLabel(p)}`,
    `Equipe: ${rosterNames(p).length} funcionário(s)`,
    `Simulação: ${simulationId.slice(0, 8).toUpperCase()}`,
  ].join("\n");
  return wallaceContactUrl(message);
}
