import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, Clock3, FileCheck2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Header, Footer, TechnologyContact } from "@/components/journey/shared";
import team from "@/assets/team.asset.json";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "JORNADAI — o seu gerenciador de jornada" },
      {
        name: "description",
        content:
          "Conheça o JORNADAI: organize a jornada 5x2, as folgas e os horários da sua equipe, com relatório para impressão e assessoria da Moura.",
      },
      { property: "og:title", content: "JORNADAI — o seu gerenciador de jornada" },
      {
        property: "og:description",
        content:
          "Sua equipe, seus horários, uma jornada mais organizada. Conheça o JORNADAI, da Moura Assessoria Empresarial.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Presentation,
});

function Presentation() {
  return (
    <>
      <Header />
      <main>
        <section className="presentation-cover">
          <img src={team.url} alt="Equipe reunida em uma mesa de trabalho" className="presentation-photo" />
          <div className="presentation-shade" />
          <div className="page-wrap presentation-copy">
            <p className="mb-5 text-xs font-semibold text-gold">JORNADA ORGANIZADA. EQUIPE EM SINTONIA.</p>
            <h1>JORNAD<span className="text-gold">AI</span></h1>
            <p className="presentation-tagline">o seu gerenciador de jornada</p>
            <p className="presentation-description">Mais clareza para organizar os horários, distribuir as folgas e planejar a jornada da sua equipe.</p>
            <Button asChild className="mt-8 h-12 px-7">
              <Link to="/planejador">Usar a ferramenta <ArrowRight /></Link>
            </Button>
            <p className="mt-5 text-xs text-ink-foreground">Simulação gratuita · Escala 5×2 · Relatório para impressão</p>
          </div>
        </section>
        <section className="page-wrap presentation-details">
          <div className="mb-9 flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="mb-3 text-xs font-semibold text-muted-foreground">DO EXPEDIENTE À ESCALA</p>
              <h2 className="text-2xl font-bold">Um planejamento que acompanha sua empresa.</h2>
            </div>
            <TechnologyContact />
          </div>
          <div className="presentation-benefits">
            <div><Clock3 className="text-gold" /><h3>Seu funcionamento</h3><p>Horários definidos, dia todo ou operação 24 horas, conforme a realidade da empresa.</p></div>
            <div><CalendarDays className="text-gold" /><h3>Sua equipe</h3><p>Funcionários identificados, carga contratual e folgas em rodízio semanal.</p></div>
            <div><FileCheck2 className="text-gold" /><h3>Sua decisão</h3><p>Análise e escala nominal em PDF, com alertas para conferência profissional.</p></div>
          </div>
          <p className="mt-8 border-t border-border pt-5 text-xs leading-6 text-muted-foreground">Uma criação da Moura Assessoria Empresarial. A simulação não representa homologação jurídica; sua aplicação depende da conferência contratual, trabalhista e sindical.</p>
        </section>
      </main>
      <Footer />
    </>
  );
}
