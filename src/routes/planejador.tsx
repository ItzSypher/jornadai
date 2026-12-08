import { createFileRoute } from "@tanstack/react-router";
import { PlannerApp } from "@/components/journey/planner";

export const Route = createFileRoute("/planejador")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "JORNADAI — Gerenciador de jornada 5x2" },
      { name: "description", content: "Organize funcionários, horários e rodízio semanal com o JORNADAI. Gere a análise e a escala em PDF para impressão." },
      { property: "og:title", content: "JORNADAI — Gerenciador de jornada 5x2" },
      { property: "og:description", content: "Simule jornadas e folgas por funcionário, com conferência trabalhista responsável da Moura Assessoria Empresarial." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlannerApp,
});