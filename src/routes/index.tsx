import { createFileRoute } from "@tanstack/react-router";
import { PlannerApp } from "@/components/journey/planner";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Moura — Planejador Inteligente de Jornada 5x2" },
      {
        name: "description",
        content:
          "Simule a jornada de trabalho 5x2, confira horários e intervalos e gere seu relatório com a Moura Assessoria Empresarial.",
      },
      { property: "og:title", content: "Moura — Planejador Inteligente de Jornada 5x2" },
      {
        property: "og:description",
        content:
          "Organize a jornada da sua empresa com cálculos claros e conferência trabalhista responsável.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlannerApp,
});
