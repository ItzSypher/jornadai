import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandName } from "@/components/journey/shared";
import { publicParameters } from "@/lib/journey/functions";
import { campaignStatus } from "@/lib/journey/campaign";
import { wallaceContactUrl } from "@/lib/journey/contact";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "JORNADAI: escala 5x2 e PDF mensal para sua equipe" },
      {
        name: "description",
        content:
          "Monte a escala 5x2 da sua equipe, distribua as folgas em rodízio semanal e baixe o relatório mensal com nomes, horários e alertas.",
      },
      { property: "og:title", content: "JORNADAI: escala 5x2 e PDF mensal para sua equipe" },
      {
        property: "og:description",
        content:
          "Planeje horários e folgas por funcionário, veja a cobertura diária e gere o PDF mensal para impressão.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Presentation,
});

const weekDays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const previewRows = [
  ["Funcionário 1", "08–17", "08–17", "08–17", "08–17", "08–17", "Folga", "Folga"],
  ["Funcionário 2", "Folga", "08–17", "08–17", "08–17", "08–17", "08–17", "Folga"],
  ["Funcionário 3", "08–17", "Folga", "08–17", "08–17", "08–17", "08–17", "Folga"],
];

function WeeklyPreview() {
  return (
    <div className="landing-app" data-enter-media>
      <div className="landing-app-bar">
        <BrandName />
        <span>Semana 1 de 3</span>
      </div>
      <div className="landing-app-body">
        <div className="landing-app-context">
          <strong>Escala sugerida</strong>
          <span>3 funcionários · 40h semanais</span>
        </div>
        <table className="landing-schedule">
          <caption className="sr-only">Exemplo da escala semanal gerada pelo JORNADAI</caption>
          <thead>
            <tr>
              <th>Equipe</th>
              {weekDays.map((day, index) => (
                <th key={day} className={index > 2 ? "landing-optional-day" : undefined}>{day}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {previewRows.map(([name, ...values]) => (
              <tr key={name}>
                <td>{name}</td>
                {values.map((value, index) => (
                  <td
                    key={`${name}-${weekDays[index]}`}
                    className={`${index > 2 ? "landing-optional-day" : ""} ${value === "Folga" ? "is-rest" : ""}`}
                  >
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="landing-app-foot">
          <span>5 dias de trabalho</span>
          <strong>2 folgas por funcionário</strong>
        </div>
      </div>
    </div>
  );
}

function LandingHeader() {
  return (
    <header className="landing-topbar">
      <a className="landing-skip" href="#conteudo">Ir para o conteúdo</a>
      <div className="landing-wrap landing-nav">
        <Link to="/" className="landing-wordmark" aria-label="JORNADAI — início">
          <BrandName />
          <small>o seu gerenciador de jornada</small>
        </Link>
        <nav className="landing-nav-links" aria-label="Nesta página">
          <a href="#como-funciona">Como funciona</a>
          <a href="#relatorio">Relatório</a>
          <Link to="/admin">Administração</Link>
        </nav>
        <Button asChild className="landing-action landing-nav-action">
          <Link to="/planejador">Planejar minha escala <ArrowRight /></Link>
        </Button>
      </div>
    </header>
  );
}

function Presentation() {
  const parameters = useQuery({
    queryKey: ["parameters"],
    queryFn: () => publicParameters(),
    staleTime: 60_000,
  });
  const access = parameters.data
    ? campaignStatus(parameters.data.free_access_starts_at, parameters.data.free_access_ends_at)
    : null;
  const offer = access === "active"
    ? "48 horas de uso gratuito para todos. Não é preciso criar uma conta."
    : access === "expired"
      ? "A campanha gratuita terminou. Fale com a Moura para consultar o acesso."
      : access === "upcoming"
        ? "A liberação geral de 48 horas começa em breve."
        : "Escala 5x2, rodízio semanal e PDF mensal.";

  return (
    <div className="landing-page">
      <LandingHeader />
      <main id="conteudo">
        <section className="landing-hero" aria-labelledby="hero-title" data-enter>
          <div className="landing-wrap landing-hero-grid">
            <div className="landing-hero-copy">
              <p className="landing-overline">JORNADAI · Moura Assessoria Empresarial</p>
              <h1 id="hero-title">Escala 5x2 para a sua equipe</h1>
              <p className="landing-lead">
                Informe o funcionamento, os funcionários e a jornada contratual. O JORNADAI distribui as folgas e prepara o relatório mensal em PDF.
              </p>
              <Button asChild className="landing-action landing-hero-action">
                <Link to="/planejador">Planejar minha escala <ArrowRight /></Link>
              </Button>
              <p className="landing-offer">{offer}</p>
            </div>
            <WeeklyPreview />
          </div>
        </section>

        <section className="landing-section" id="como-funciona" aria-labelledby="steps-title">
          <div className="landing-wrap">
            <div className="landing-section-head">
              <h2 id="steps-title">O caminho até a escala</h2>
              <p>Os dados da empresa viram uma escala nominal, com cobertura diária e folgas distribuídas.</p>
            </div>
            <div className="landing-step-grid">
              <article className="landing-step-card">
                <span className="landing-step-number">01</span>
                <h3>Informe o funcionamento</h3>
                <p>Defina os dias, o turno e a carga contratual de 40, 42 ou 44 horas.</p>
                <div className="landing-mini-form" aria-hidden="true">
                  <span>Funcionamento</span><strong>Segunda a sábado</strong>
                  <span>Jornada contratual</span><strong>40 horas semanais</strong>
                </div>
              </article>
              <article className="landing-step-card">
                <span className="landing-step-number">02</span>
                <h3>Distribua as folgas</h3>
                <p>O rodízio muda as folgas entre os funcionários e mantém a cobertura visível.</p>
                <div className="landing-mini-roster" aria-hidden="true">
                  <span>Funcionário 1</span><strong>Sáb e Dom</strong>
                  <span>Funcionário 2</span><strong>Seg e Dom</strong>
                  <span>Funcionário 3</span><strong>Ter e Dom</strong>
                </div>
              </article>
              <article className="landing-step-card">
                <span className="landing-step-number">03</span>
                <h3>Baixe o relatório</h3>
                <p>Após o contato, baixe o PDF e abra uma conversa com o Wallace no WhatsApp.</p>
                <div className="landing-mini-report" aria-hidden="true">
                  <strong>PDF</strong>
                  <span>Resumo da jornada</span>
                  <span>Escala de todo o mês</span>
                  <span>Horários por funcionário</span>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="landing-section landing-report" id="relatorio" aria-labelledby="report-title">
          <div className="landing-wrap landing-report-grid">
            <div className="landing-report-copy">
              <h2 id="report-title">O mês inteiro no relatório</h2>
              <p>
                A segunda folha reúne todas as semanas do mês da emissão, com datas, nomes, horários e folgas. As semanas seguintes detalham cada rodízio.
              </p>
              <ul>
                <li>Escala nominal para impressão</li>
                <li>Cobertura diária da equipe</li>
                <li>Alertas para conferência profissional</li>
              </ul>
            </div>
            <div className="landing-paper" aria-label="Prévia da escala mensal no PDF">
              <div className="landing-paper-head">
                <BrandName />
                <span>Escala mensal</span>
              </div>
              <strong className="landing-paper-title">Mês da emissão</strong>
              {["01–07", "08–14", "15–21", "22–28"].map((dates, index) => (
                <div className="landing-paper-week" key={dates}>
                  <span>Semana {index + 1}</span>
                  <strong>{dates}</strong>
                  <span>Rodízio {(index % 3) + 1}</span>
                </div>
              ))}
              <div className="landing-paper-line" />
              <p>Nomes · entradas · intervalos · saídas · folgas</p>
            </div>
          </div>
        </section>

        <section className="landing-close" aria-labelledby="close-title">
          <div className="landing-wrap landing-close-grid">
            <div>
              <h2 id="close-title">Planeje a jornada da sua equipe</h2>
              <p>Comece pelos dias de funcionamento. O JORNADAI organiza o restante da simulação.</p>
            </div>
            <div className="landing-close-action">
              <Button asChild className="landing-action landing-hero-action">
                <Link to="/planejador">Planejar minha escala <ArrowRight /></Link>
              </Button>
              <p>{offer}</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-wrap landing-footer-grid">
          <div>
            <div className="landing-footer-brand"><BrandName /></div>
            <p>Titularidade e criação: Moura Assessoria Empresarial</p>
            <p>Contabilidade · Assessoria Empresarial · Gestão · Consultoria Trabalhista</p>
          </div>
          <div className="landing-footer-links">
            <Link to="/admin">Administração <ArrowUpRight /></Link>
            <a href="https://moura.app.br" target="_blank" rel="noreferrer">moura.app.br <ArrowUpRight /></a>
            <a href={wallaceContactUrl("Olá, Wallace Moura! Gostaria de saber mais sobre o JORNADAI.")} target="_blank" rel="noreferrer">
              Falar com Wallace Moura <ArrowUpRight />
            </a>
            <a href="https://wa.me/552120706931?text=Ol%C3%A1%21%20Gostaria%20de%20falar%20com%20a%20Moura%20Tecnologia%20sobre%20o%20JORNADAI." target="_blank" rel="noreferrer">
              Moura Tecnologia <ArrowUpRight />
            </a>
          </div>
          <p className="landing-legal">
            A simulação não representa homologação jurídica. Sua aplicação depende da conferência contratual, trabalhista e sindical.
          </p>
        </div>
      </footer>
    </div>
  );
}
