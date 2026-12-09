import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Building2,
  Clock3,
  UserRound,
  CalendarDays,
  FileCheck2,
  ArrowRight,
  ArrowLeft,
  Check,
  Info,
  ShieldCheck,
  LockKeyhole,
  RotateCcw,
  Download,
  TriangleAlert,
  MessageCircle,
  ChevronDown,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Header, Footer, Field, Choice, BrandName } from "./shared";
import { initialPlanner, days, shortDays, type Planner, type ScheduleRow } from "@/lib/journey/model";
import { generateSchedule, calculate, duration, shift } from "@/lib/journey/calculator";
import { checkCompliance, legalSources, disclaimer } from "@/lib/journey/compliance";
import { checkTrial, publicParameters, publicRules, saveSimulation } from "@/lib/journey/functions";
import { normalizeCnpj, normalizeEmail, trialAllows, trialMessage } from "@/lib/journey/trial";
import { createReport } from "@/lib/journey/report";
import { deliverFile } from "@/lib/download";
import { operatingModes, businessLabel } from "@/lib/journey/business";
import {
  contractualHours,
  coverageGapLabel,
  generateRosterCycle,
  resizeEmployeeNames,
  rosterCoverage,
} from "@/lib/journey/roster";
import { lookupPostalAddress } from "@/lib/journey/postal-address";
import { publicAccessEnabled } from "@/lib/journey/campaign";
import { wallaceContactUrl, wallaceJourneyUrl } from "@/lib/journey/contact";
import { RosterTable } from "./roster-table";
const steps = [
  { title: "Sua empresa", sub: "Informações da empresa", icon: Building2 },
  { title: "Funcionamento", sub: "Dias e horários de operação", icon: Clock3 },
  { title: "Funcionários", sub: "Equipe e carga contratual", icon: UserRound },
  { title: "Escala 5x2", sub: "Jornada, intervalos e folgas", icon: CalendarDays },
  { title: "Resultado", sub: "Sua simulação e relatório", icon: FileCheck2 },
];
const states = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
];
export function PlannerApp() {
  const [p, setP] = useState<Planner>({ ...initialPlanner });
  const [postalBusy, setPostalBusy] = useState(false);
  const [postalError, setPostalError] = useState("");
  const postalRequest = useRef(0);
  const [step, setStep] = useState(0);
  const [rosterWeek, setRosterWeek] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const [customBusiness, setCustomBusiness] = useState(false);
  const [leadOpen, setLeadOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [consent, setConsent] = useState(false);
  const [success, setSuccess] = useState("");
  const [readyReport, setReadyReport] = useState<{ blob: Blob; filename: string; whatsappUrl: string } | null>(null);
  const [lead, setLead] = useState({ name: "", company: "", email: "", phone: "" });
  const save = useServerFn(saveSimulation);
  const check = useServerFn(checkTrial);
  const [trialNotice, setTrialNotice] = useState("");
  const trialChecks = useRef(new Map<string, string>());
  /** Advisory early check; the server repeats it before issuing the report. */
  async function verifyTrial(rawEmail: string) {
    const email = normalizeEmail(rawEmail);
    const cnpj = normalizeCnpj(p.cnpj);
    const identity = `${email}:${cnpj}`;
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setTrialNotice("");
      return true;
    }
    let notice = trialChecks.current.get(identity);
    if (notice === undefined) {
      try {
        const { status } = await check({ data: { email, cnpj } });
        notice = trialAllows(status) ? "" : trialMessage(status);
        trialChecks.current.set(identity, notice);
      } catch {
        notice = "";
      }
    }
    setTrialNotice(notice);
    return !notice;
  }
  const trialAlert = trialNotice ? (
    <div role="alert" className="alert-warning full">
      <p>{trialNotice}</p>
      <Button asChild variant="outline" size="sm" className="mt-3">
        <a
          href={wallaceContactUrl("Olá, Wallace Moura! Já fiz meu teste gratuito no JORNADAI e gostaria de liberar um novo acesso.")}
          target="_blank"
          rel="noreferrer"
        >
          <MessageCircle /> Falar com Wallace Moura
        </a>
      </Button>
    </div>
  ) : null;
  const parameters = useQuery({
    queryKey: ["parameters"],
    queryFn: () => publicParameters(),
    staleTime: 60000,
    refetchInterval: 60000,
    retry: 2,
  });
  const ruleQuery = useQuery({
    queryKey: ["public-rules"],
    queryFn: () => publicRules(),
    staleTime: 60000,
  });
  const factor = Number(parameters.data?.monthly_factor ?? 5);
  const access = publicAccessEnabled(parameters.data);
  const rows = p.rows.length ? p.rows : generateSchedule(p);
  const cycle = generateRosterCycle({ ...p, rows });
  const selectedWeek = rosterWeek % cycle.length;
  const roster = cycle[selectedWeek] ?? [];
  const employeeResults = cycle.flat().map((schedule) => calculate(schedule.rows, p.hours, factor));
  const result = employeeResults[0] ?? calculate(rows, p.hours, factor);
  const weeklyTotals = employeeResults.map((item) => item.total);
  const monthlyTotals = employeeResults.map((item) => item.monthly);
  const averageTotals = employeeResults.map((item) => item.average);
  const totalLabel = weeklyTotals.every((total) => total === weeklyTotals[0])
    ? duration(result.total)
    : `${duration(Math.min(...weeklyTotals))}–${duration(Math.max(...weeklyTotals))}`;
  const monthlyLabel = monthlyTotals.every((total) => total === monthlyTotals[0])
    ? duration(result.monthly)
    : `${duration(Math.min(...monthlyTotals))}–${duration(Math.max(...monthlyTotals))}`;
  const averageLabel = averageTotals.every((total) => total === averageTotals[0])
    ? duration(result.average)
    : `${duration(Math.min(...averageTotals))}–${duration(Math.max(...averageTotals))}`;
  const coverage = rosterCoverage(roster, p);
  const previewRows = generateSchedule(p);
  const previewCycle = generateRosterCycle({ ...p, rows: previewRows });
  const previewRoster = previewCycle[rosterWeek % previewCycle.length] ?? [];
  const closedDays = Array.from({ length: 7 }, (_, day) => day).filter(
    (day) => !p.businessDays.includes(day),
  );
  const distributionMessage =
    p.businessDays.length === 5
      ? "Como a empresa funciona cinco dias, as duas folgas da escala 5x2 ficam nos dias sem funcionamento. Para alternar folgas em dias de expediente, ajuste o funcionamento na etapa 2."
      : p.businessDays.length === 6
        ? `A folga de ${closedDays.map((day) => days[day]).join(" e ")} é comum; a segunda folga muda entre os funcionários para manter a cobertura.`
        : "As duas folgas são distribuídas entre os funcionários, evitando deixar um dia de funcionamento sem cobertura.";
  const dailyRows = Array.from({ length: 7 }, (_, day) => {
    const working = roster.find((schedule) => !schedule.rows[day]?.off)?.rows[day];
    return working ?? rows.find((row) => row.day === day) ?? previewRows[day];
  });
  const compliance = checkCompliance({ ...p, rows }, ruleQuery.data ?? []);
  const weekSelector = (weeks: typeof cycle) =>
    weeks.length > 1 ? (
      <Field label="Semana do rodízio">
        <select
          aria-label="Semana do rodízio"
          value={rosterWeek % weeks.length}
          onChange={(e) => setRosterWeek(Number(e.target.value))}
        >
          {weeks.map((_, index) => (
            <option key={index} value={index}>
              Semana {index + 1} de {weeks.length}
            </option>
          ))}
        </select>
      </Field>
    ) : null;
  function update<K extends keyof Planner>(key: K, value: Planner[K]) {
    setP((old) => ({ ...old, [key]: value }));
    setSuccess("");
    setReadyReport(null);
  }
  function updateRows(change: (rows: ScheduleRow[]) => ScheduleRow[]) {
    setP((old) => ({
      ...old,
      hourDistribution: "custom",
      rows: change(
        old.rows.length === 7
          ? old.rows
          : generateSchedule({ ...old, hourDistribution: "automatic" }),
      ),
    }));
    setSuccess("");
    setReadyReport(null);
  }
  const text = (
    key: keyof Planner,
    label: string,
    placeholder = "",
    type = "text",
    full = false,
  ) => (
    <Field label={label} full={full}>
      <input
        type={type}
        placeholder={placeholder}
        value={String(p[key])}
        onChange={(e) => update(key, e.target.value as never)}
      />
    </Field>
  );
  async function searchPostalAddress() {
    const request = ++postalRequest.current;
    setPostalError("");
    setPostalBusy(true);
    try {
      const address = await lookupPostalAddress(p.cep);
      if (request === postalRequest.current) setP((old) => ({ ...old, ...address }));
    } catch (e) {
      if (request === postalRequest.current)
        setPostalError(
          e instanceof Error
            ? e.message
            : "Não foi possível buscar o CEP. Preencha o endereço manualmente.",
        );
    } finally {
      if (request === postalRequest.current) setPostalBusy(false);
    }
  }
  async function next() {
    setError("");
    if (step === 0 && !(await verifyTrial(p.email))) return;
    if (step === 3) {
      const generated = generateSchedule(p);
      if (!calculate(generated, p.hours).valid) {
        setError("Ajuste o início do intervalo para que ele esteja dentro da jornada.");
        return;
      }
      update("rows", generated);
    }
    setStep((s) => Math.min(4, s + 1));
    setFurthest((s) => Math.max(s, step + 1));
  }
  function openLead() {
    setLead({ name: p.responsible, company: p.company, email: p.email, phone: p.phone });
    setError("");
    setConsent(false);
    setLeadOpen(true);
    void verifyTrial(p.email);
  }
  async function report(e: React.FormEvent) {
    e.preventDefault();
    if (normalizeCnpj(p.cnpj).length !== 14) {
      setError("Informe o CNPJ da empresa com 14 dígitos na primeira etapa.");
      return;
    }
    if (!(await verifyTrial(lead.email))) return;
    setBusy(true);
    setError("");
    try {
      const planner = {
        ...p,
        rows,
        company: lead.company,
        responsible: lead.name,
        email: lead.email,
        phone: lead.phone,
      };
      const record = await save({
        data: { planner, ...lead, consent: consent as true, report: true },
      });
      const doc = await createReport(planner, record.id, record.created_at, factor, record.result.compliance);
      setReadyReport({
        blob: doc.output("blob"),
        filename: `JORNADAI-escala-5x2-${record.id.slice(0, 8)}.pdf`,
        whatsappUrl: wallaceJourneyUrl(planner, record.id),
      });
      setLeadOpen(false);
      trialChecks.current.clear();
      setSuccess(`PDF pronto. Simulação ${record.id.slice(0, 8).toUpperCase()}: baixe o arquivo e abra a conversa personalizada com Wallace Moura.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível gerar o relatório.");
    } finally {
      setBusy(false);
    }
  }
  async function downloadAndContact() {
    if (!readyReport) return;
    await deliverFile(readyReport.blob, readyReport.filename);
    window.location.assign(readyReport.whatsappUrl);
  }
  if (!access) {
    return (
      <>
        <Header />
        <main className="page-wrap py-10">
          <section className="form-panel mx-auto max-w-2xl">
            <div className="panel-head">
              <h1 className="headline">{parameters.isPending ? "Carregando acesso…" : parameters.isError ? "Não foi possível conferir o acesso" : "Acesso temporariamente indisponível"}</h1>
              <p className="mt-4 text-sm leading-6 text-muted-foreground">
                {parameters.isPending ? "Aguarde um momento." : parameters.isError ? "Tente novamente em instantes." : "O uso do JORNADAI foi pausado pela administração. Fale com Wallace Moura para consultar o acesso."}
              </p>
            </div>
            <div className="panel-body">
              {parameters.isError && (
                <Button className="mb-4 h-11 w-full" onClick={() => void parameters.refetch()} disabled={parameters.isFetching}>
                  {parameters.isFetching ? "Verificando acesso…" : "Tentar abrir novamente"}
                </Button>
              )}
              <Button asChild className="h-11 w-full">
                <a
                  href={wallaceContactUrl("Olá, Wallace Moura! Gostaria de consultar a liberação do acesso ao JORNADAI.")}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle /> Falar com Wallace Moura <ArrowRight />
                </a>
              </Button>
            </div>
          </section>
        </main>
        <Footer />
      </>
    );
  }
  const current = steps[step];
  const Icon = current?.icon ?? Building2;
  return (
    <>
      <Header />
      <main className="page-wrap">
        <div className="flex flex-wrap items-end justify-between gap-5 pb-7 pt-9">
          <div>
            <p className="mb-3 text-xs font-medium text-muted-foreground">
              Planejamento de jornada · escala 5×2
            </p>
            <h1 className="headline">
              <BrandName /> <span className="text-muted-foreground">· Escala 5×2</span>
            </h1>
            <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
              o seu gerenciador de jornada
            </p>
          </div>
          {access && (
            <p className="pb-1 text-xs text-muted-foreground">
              Uso gratuito para todos
            </p>
          )}
        </div>
        <div className="mb-7 border-b border-border" />
        <div className="workspace">
          <aside className="w-full">
            <nav className="step-nav" aria-label="Etapas da simulação">
              {steps.map((s, i) => (
                <Button
                  key={s.title}
                  variant="step"
                  className={`step-item ${step === i ? "active" : ""} ${step > i ? "completed" : ""}`}
                  aria-label={`Etapa ${i + 1}: ${s.title}`}
                  aria-current={step === i ? "step" : undefined}
                  disabled={i > furthest}
                  onClick={() => {
                    setStep(i);
                    setError("");
                  }}
                >
                  <span className="step-number">
                    {step > i ? <Check size={15} /> : String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="step-copy">
                    <strong className="block text-xs font-semibold">{s.title}</strong>
                    <span className="mt-1 block text-[10px] font-normal text-muted-foreground">
                      {s.sub}
                    </span>
                  </span>
                </Button>
              ))}
            </nav>
            <div className="side-note mt-7 border-t border-border px-3 pt-5">
              <div className="flex items-center gap-2 text-[11px] font-semibold">
                <LockKeyhole size={13} className="text-muted-foreground" /> Privacidade em primeiro
                lugar
              </div>
              <p className="mt-2 text-[10px] leading-5 text-muted-foreground">
                Os dados de contato só são enviados à Moura com sua autorização, ao gerar o
                relatório.
              </p>
            </div>
          </aside>
          <section className="form-panel">
            <div className="panel-head">
              <div className="mb-5 flex items-center justify-between">
                <span className="text-[10px] font-medium text-muted-foreground">
                  ETAPA {String(step + 1).padStart(2, "0")} DE 05
                </span>
                <div className="progress-track">
                  <div className="progress-fill" data-step={step} />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-secondary">
                  <Icon size={20} />
                </span>
                <h2 className="text-lg font-bold">
                  {step === 0
                    ? "Vamos conhecer sua empresa"
                    : step === 1
                      ? "Como sua empresa funciona?"
                      : step === 2
                        ? "Quem faz parte da jornada?"
                        : step === 3
                          ? "Configure sua escala 5×2"
                          : "Sua proposta de jornada"}
                </h2>
              </div>
              <p className="mt-3 text-xs leading-5 text-muted-foreground">
                {step === 0
                  ? "Preencha os dados abaixo para personalizar sua simulação."
                  : step === 1
                    ? "Informe os dias e horários de funcionamento da empresa."
                    : step === 2
                      ? "Defina a carga horária prevista no contrato de trabalho."
                      : step === 3
                        ? "Escolha a preferência de folgas e o intervalo; a escala será distribuída entre a equipe."
                        : "Confira os horários e as pendências antes de aplicar a escala."}
              </p>
            </div>
            <div className="panel-body">
              {step === 0 && (
                <>
                  <div className="fields">
                    {text("company", "Nome da empresa", "Ex.: Nome da sua empresa", "text", true)}
                    <Field label="CNPJ">
                      <input inputMode="numeric" placeholder="00.000.000/0000-00" maxLength={18} value={p.cnpj}
                        onChange={(e) => { setTrialNotice(""); update("cnpj", e.target.value); }}
                        onBlur={() => void verifyTrial(p.email)} />
                    </Field>
                    {text("activity", "Atividade", "Ex.: Comércio varejista", "text", true)}
                    <Field label="Turno de funcionamento" full>
                      <select value={p.operatingMode} onChange={(e) => {
                        const value = e.target.value;
                        if (value !== "regular" && value !== "integral" && value !== "overnight" && value !== "24h") return;
                        const opening = value === "24h" ? "00:00" : value === "overnight" ? "18:00" : value === "integral" ? "06:00" : "08:00";
                        const closing = value === "24h" ? "00:00" : value === "overnight" ? "06:00" : value === "integral" ? "22:00" : "18:00";
                        setP((old) => ({ ...old, operatingMode: value, opening, closing, continuous: value === "24h" || old.continuous, dailyBusiness: old.dailyBusiness.map((day) => ({ ...day, open: opening, close: closing })), rows: [] }));
                        setReadyReport(null);
                        setSuccess("");
                      }}>
                        {Object.entries(operatingModes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </Field>
                    <Field label="CEP">
                      <input
                        inputMode="numeric"
                        autoComplete="postal-code"
                        placeholder="00000-000"
                        maxLength={9}
                        value={p.cep}
                        onChange={(e) => {
                          postalRequest.current++;
                          setPostalBusy(false);
                          setPostalError("");
                          const digits = e.target.value.replace(/\D/g, "").slice(0, 8);
                          update(
                            "cep",
                            digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits,
                          );
                        }}
                        onBlur={() => {
                          if (p.cep.replace(/\D/g, "").length === 8) void searchPostalAddress();
                        }}
                      />
                    </Field>
                    <div className="flex items-end">
                      <Button
                        variant="outline"
                        disabled={postalBusy}
                        onClick={() => void searchPostalAddress()}
                      >
                        {postalBusy ? "Buscando…" : "Buscar endereço"}
                      </Button>
                    </div>
                    {postalError && (
                      <p role="alert" className="full text-xs text-destructive">
                        {postalError}
                      </p>
                    )}
                    {text("street", "Endereço", "Rua / avenida", "text", true)}
                    {text("addressNumber", "Número", "Número / s/n")}
                    {text("neighborhood", "Bairro", "Bairro")}
                    {text("city", "Município", "Sua cidade")}
                    <Field label="Estado">
                      <select value={p.state} onChange={(e) => update("state", e.target.value)}>
                        <option value="">Selecione o estado</option>
                        {states.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </Field>
                    <div className="full mt-1 border-t border-border pt-5">
                      <h3 className="flex items-center gap-2 text-xs font-semibold">
                        <UserRound size={14} className="text-muted-foreground" /> Contato
                      </h3>
                    </div>
                    {text(
                      "responsible",
                      "Responsável pelo preenchimento",
                      "Seu nome",
                      "text",
                      true,
                    )}
                    <Field label="E-mail">
                      <input
                        type="email"
                        placeholder="voce@empresa.com.br"
                        value={p.email}
                        onChange={(e) => {
                          setTrialNotice("");
                          update("email", e.target.value);
                        }}
                        onBlur={(e) => void verifyTrial(e.target.value)}
                      />
                    </Field>
                    {text("phone", "WhatsApp", "(00) 00000-0000", "tel")}
                    {trialAlert}
                  </div>
                  <div className="info-note mt-6">
                    <Info size={16} className="mt-0.5 shrink-0" />
                    <p>
                      Essas informações personalizam seu relatório. Você pode avançar sem preencher
                      os dados da empresa. Para emitir o PDF, informe o CNPJ: o teste grátis é único por e-mail ou CNPJ.
                    </p>
                  </div>
                </>
              )}
              {step === 1 && (
                <>
                  <div className="fields">
                    <Field label="Dias de funcionamento" full>
                      <select
                        value={
                          customBusiness
                            ? "custom"
                            : p.businessDays.length === 5
                              ? "week"
                              : p.businessDays.length === 6
                                ? "sat"
                                : "all"
                        }
                        onChange={(e) => {
                          setCustomBusiness(e.target.value === "custom");
                          if (e.target.value !== "custom")
                            update(
                              "businessDays",
                              Array.from(
                                {
                                  length:
                                    e.target.value === "week"
                                      ? 5
                                      : e.target.value === "sat"
                                        ? 6
                                        : 7,
                                },
                                (_, i) => i,
                              ),
                            );
                        }}
                      >
                        <option value="week">Segunda a sexta</option>
                        <option value="sat">Segunda a sábado</option>
                        <option value="all">Segunda a domingo / todos os dias</option>
                        <option value="custom">Personalizado</option>
                      </select>
                    </Field>
                    {customBusiness && (
                      <div className="full flex flex-wrap gap-4">
                        {shortDays.map((d, i) => (
                          <Choice
                            key={d}
                            label={d}
                            checked={p.businessDays.includes(i)}
                            onChange={(v) =>
                              update(
                                "businessDays",
                                v
                                  ? [...p.businessDays, i]
                                  : p.businessDays.filter((day) => day !== i),
                              )
                            }
                          />
                        ))}
                      </div>
                    )}
                    <div className="full border-b border-border pb-3 text-xs font-semibold">{businessLabel(p)}</div>
                    {p.operatingMode !== "24h" && <Field label="Abertura">
                      <input
                        type="time"
                        value={p.opening}
                        onChange={(e) => {
                          update("opening", e.target.value);
                          update(
                            "dailyBusiness",
                            p.dailyBusiness.map((d) => ({ ...d, open: e.target.value })),
                          );
                        }}
                      />
                    </Field>}
                    {p.operatingMode !== "24h" && <Field label="Fechamento">
                      <input
                        type="time"
                        value={p.closing}
                        onChange={(e) => {
                          update("closing", e.target.value);
                          update(
                            "dailyBusiness",
                            p.dailyBusiness.map((d) => ({ ...d, close: e.target.value })),
                          );
                        }}
                      />
                    </Field>}
                  </div>
                  <div className="mt-6 space-y-5">
                    <Choice
                      label="A empresa funciona no horário de almoço"
                      checked={p.lunchOpen}
                      onChange={(v) => update("lunchOpen", v)}
                    />
                    <Choice
                      label="O atendimento precisa ser mantido durante todo o expediente"
                      checked={p.continuous}
                      onChange={(v) => update("continuous", v)}
                    />
                    <Choice
                      label="É necessária cobertura por mais de um funcionário"
                      checked={p.coverage}
                      onChange={(v) => update("coverage", v)}
                    />
                  </div>
                  {p.operatingMode !== "24h" && <details className="mt-7">
                    <summary className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
                      <Plus size={14} /> Horários diferentes por dia <ChevronDown size={13} />
                    </summary>
                    <div className="mt-4 space-y-3">
                      {p.dailyBusiness
                        .filter((b) => p.businessDays.includes(b.day))
                        .map((b) => (
                          <div key={b.day} className="flex items-center gap-3">
                            <span className="w-12 text-xs">{shortDays[b.day]}</span>
                            <Field label="Abertura">
                              <input
                                type="time"
                                value={b.open}
                                onChange={(e) =>
                                  update(
                                    "dailyBusiness",
                                    p.dailyBusiness.map((d) =>
                                      d.day === b.day ? { ...d, open: e.target.value } : d,
                                    ),
                                  )
                                }
                              />
                            </Field>
                            <Field label="Fechamento">
                              <input
                                type="time"
                                value={b.close}
                                onChange={(e) =>
                                  update(
                                    "dailyBusiness",
                                    p.dailyBusiness.map((d) =>
                                      d.day === b.day ? { ...d, close: e.target.value } : d,
                                    ),
                                  )
                                }
                              />
                            </Field>
                          </div>
                        ))}
                    </div>
                  </details>}
                </>
              )}
              {step === 2 && (
                <div className="fields">
                  <Field label="Quantidade de funcionários" full>
                    <input
                      type="number"
                      min="1"
                      max="200"
                      step="1"
                      value={p.employees}
                      onChange={(e) => {
                        const value = e.target.value;
                        setP((old) => ({
                          ...old,
                          employees: value,
                          employeeNames: resizeEmployeeNames(old.employeeNames, Number(value)),
                        }));
                        setSuccess("");
                      }}
                      onBlur={() => update("employees", String(p.employeeNames.length))}
                    />
                  </Field>
                  {p.employeeNames.map((name, i) => (
                    <Field key={i} label={`Nome do funcionário ${i + 1}`} full>
                      <input
                        maxLength={120}
                        placeholder="Nome do funcionário"
                        value={name}
                        onChange={(e) =>
                          update(
                            "employeeNames",
                            p.employeeNames.map((value, index) =>
                              index === i ? e.target.value : value,
                            ),
                          )
                        }
                      />
                    </Field>
                  ))}
                  <Field label="Jornada prevista no contrato" full>
                    <div
                      className="flex flex-wrap gap-2"
                      role="group"
                      aria-label="Jornada prevista no contrato"
                    >
                      {contractualHours.map((h) => (
                        <Button
                          key={h}
                          variant={p.hours === h ? "ink" : "outline"}
                          aria-pressed={p.hours === h}
                          onClick={() => update("hours", h)}
                        >
                          {h}h semanais
                        </Button>
                      ))}
                    </div>
                  </Field>
                </div>
              )}
              {step === 3 && (
                <>
                  <div className="fields">
                    <Field label="Como distribuir as horas da semana" full>
                      <select
                        value={p.hourDistribution}
                        onChange={(e) => {
                          const mode = e.target.value as Planner["hourDistribution"];
                          setP((old) => ({
                            ...old,
                            hourDistribution: mode,
                            rows:
                              mode === "custom"
                                ? generateSchedule({ ...old, hourDistribution: "automatic" })
                                : old.rows,
                          }));
                          setReadyReport(null);
                        }}
                      >
                        <option value="automatic">
                          Distribuir igualmente e compensar dias com horário reduzido
                        </option>
                        <option value="custom">Indicar os horários padrão de cada dia</option>
                      </select>
                    </Field>
                    <Field label="Preferência para distribuir as folgas" full>
                      <select
                        value={p.restMode}
                        onChange={(e) => {
                          update("restMode", e.target.value);
                          update(
                            "restDays",
                            ["weekly", "distributed", "weekend"].includes(e.target.value)
                              ? [5, 6]
                              : e.target.value === "sunmon"
                                ? [0, 6]
                                : [2, 6],
                          );
                        }}
                      >
                        <option value="weekly">Rodízio semanal entre a equipe</option>
                        <option value="distributed">
                          Folgas fixas e distribuídas entre a equipe
                        </option>
                        <option value="weekend">Priorizar sábado e domingo</option>
                        <option value="sunmon">Priorizar domingo e segunda-feira</option>
                        <option value="sunother">Priorizar domingo e outro dia</option>
                        <option value="consecutive">Priorizar duas folgas consecutivas</option>
                        <option value="alternating">
                          Folgas alternadas (sujeitas a validação)
                        </option>
                      </select>
                    </Field>
                    {!["weekly", "distributed", "weekend", "sunmon"].includes(p.restMode) && (
                      <>
                        <Field label="Primeira folga">
                          <select
                            value={p.restDays[0]}
                            onChange={(e) => {
                              const d = Number(e.target.value);
                              update(
                                "restDays",
                                p.restMode === "consecutive"
                                  ? [d, (d + 1) % 7]
                                  : [d, p.restDays[1] ?? 6],
                              );
                            }}
                          >
                            {days
                              .filter((_, i) => p.restMode === "consecutive" || i !== p.restDays[1])
                              .map((d) => (
                                <option key={d} value={days.indexOf(d)}>
                                  {d}
                                </option>
                              ))}
                          </select>
                        </Field>
                        <Field label="Segunda folga">
                          <select
                            disabled={p.restMode === "consecutive" || p.restMode === "sunother"}
                            value={p.restDays[1]}
                            onChange={(e) =>
                              update("restDays", [p.restDays[0] ?? 0, Number(e.target.value)])
                            }
                          >
                            {days
                              .filter((_, i) => i !== p.restDays[0])
                              .map((d) => (
                                <option key={d} value={days.indexOf(d)}>
                                  {d}
                                </option>
                              ))}
                          </select>
                        </Field>
                      </>
                    )}
                    <Field label="Início da jornada">
                      <input
                        type="time"
                        value={p.start}
                        onChange={(e) => update("start", e.target.value)}
                      />
                    </Field>
                    <Field label="Intervalo não trabalhado">
                      <select
                        value={
                          [30, 60, 90, 120].includes(p.breakMinutes) ? p.breakMinutes : "custom"
                        }
                        onChange={(e) =>
                          update(
                            "breakMinutes",
                            e.target.value === "custom" ? 45 : Number(e.target.value),
                          )
                        }
                      >
                        <option value="30">30 minutos</option>
                        <option value="60">1 hora</option>
                        <option value="90">1 hora e 30 minutos</option>
                        <option value="120">2 horas</option>
                        <option value="custom">Personalizado</option>
                      </select>
                    </Field>
                    {![30, 60, 90, 120].includes(p.breakMinutes) && (
                      <Field label="Intervalo em minutos">
                        <input
                          type="number"
                          min="0"
                          max="240"
                          value={p.breakMinutes}
                          onChange={(e) => update("breakMinutes", Number(e.target.value))}
                        />
                      </Field>
                    )}
                    <Field label="Início do intervalo">
                      <input
                        type="time"
                        value={p.breakStart}
                        onChange={(e) => update("breakStart", e.target.value)}
                      />
                    </Field>
                    <Field label="Saída calculada">
                      <input readOnly value={previewRows.find((r) => !r.off)?.end ?? "—"} />
                    </Field>
                  </div>
                  {p.hourDistribution === "custom" && (
                    <div className="mt-6 space-y-4">
                      <p className="text-xs leading-5 text-muted-foreground">
                        Informe os horários para quem trabalha em cada dia. Dias fechados permanecem
                        como folga; a cobertura de todo o expediente será conferida no resultado.
                      </p>
                      {(p.rows.length === 7 ? p.rows : previewRows).map((row) => (
                        <div key={row.day} className="rounded-lg border border-border p-3">
                          <h3 className="mb-3 text-xs font-semibold">
                            {days[row.day]} {closedDays.includes(row.day) ? "— empresa fechada" : ""}
                          </h3>
                          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                            {(["start", "end", "breakStart"] as const).map((key, index) => (
                              <Field
                                key={key}
                                label={["Entrada", "Saída", "Início do intervalo"][index] ?? key}
                              >
                                <input
                                  type="time"
                                  disabled={closedDays.includes(row.day)}
                                  value={row[key]}
                                  onChange={(e) =>
                                    updateRows((current) =>
                                      current.map((item) =>
                                        item.day === row.day
                                          ? { ...item, [key]: e.target.value }
                                          : item,
                                      ),
                                    )
                                  }
                                />
                              </Field>
                            ))}
                            <Field label="Intervalo (min)">
                              <input
                                type="number"
                                min="0"
                                max="240"
                                disabled={closedDays.includes(row.day)}
                                value={row.breakMinutes}
                                onChange={(e) =>
                                  updateRows((current) =>
                                    current.map((item) =>
                                      item.day === row.day
                                        ? { ...item, breakMinutes: Number(e.target.value) }
                                        : item,
                                    ),
                                  )
                                }
                              />
                            </Field>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="mt-6">
                    {weekSelector(previewCycle)}
                    <RosterTable schedules={previewRoster} />
                  </div>
                  <div className="info-note mt-4">
                    <Info size={16} className="shrink-0" />
                    <p>{distributionMessage}</p>
                  </div>
                  <div className="info-note mt-6">
                    <Info size={16} className="shrink-0" />
                    <p>
                      O intervalo não integra as horas trabalhadas. Jornadas acima de 8h e
                      intervalos reduzidos exigem conferência dos documentos aplicáveis.
                    </p>
                  </div>
                </>
              )}
              {step === 4 && (
                <>
                  <div className="metrics">
                    <div className="metric">
                      <span className="text-[10px] text-muted-foreground">Contratual / semana</span>
                      <strong>{p.hours}h</strong>
                    </div>
                    <div className="metric">
                      <span className="text-[10px] text-muted-foreground">Calculada / semana</span>
                      <strong>{totalLabel}</strong>
                    </div>
                    <div className="metric">
                      <span className="text-[10px] text-muted-foreground">Média / dia</span>
                      <strong>{averageLabel}</strong>
                    </div>
                  </div>
                  <div className="mb-5 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-muted-foreground">
                    <span>
                      Mensal estimado: <b className="text-foreground">{monthlyLabel}</b> (fator{" "}
                      {factor})
                    </span>
                    <span>
                      {weeklyTotals.every((total) => total === weeklyTotals[0])
                        ? `${duration(result.difference)} ${result.difference < 0 ? "excedentes" : "faltantes"}`
                        : "Confira a carga individual na coluna Semana"}
                    </span>
                  </div>
                  {weekSelector(cycle)}
                  <RosterTable schedules={roster} />
                  <h3 className="mb-3 mt-6 text-xs font-semibold">
                    Cobertura por dia de funcionamento
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="schedule-table">
                      <thead>
                        <tr>
                          <th>Dia</th>
                          <th>Trabalhando</th>
                          <th>De folga</th>
                          <th>Cobertura do expediente</th>
                        </tr>
                      </thead>
                      <tbody>
                        {coverage.map((day) => (
                          <tr key={day.day}>
                            <td>{shortDays[day.day]}</td>
                            <td
                              className={day.working === 0 ? "text-destructive" : "font-semibold"}
                            >
                              {day.working} funcionário(s)
                            </td>
                            <td>{day.resting} funcionário(s)</td>
                            <td className={day.covered ? "text-success" : "text-destructive"}>
                              {day.covered
                                ? "Coberto, inclusive intervalos"
                                : `Sem funcionário: ${day.gaps.map(coverageGapLabel).join(", ")}`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <h3 className="mb-3 mt-6 text-xs font-semibold">
                    Detalhamento da jornada diária
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="schedule-table">
                      <thead>
                        <tr>
                          <th>Dia</th>
                          <th>Entrada</th>
                          <th>Intervalo</th>
                          <th>Retorno</th>
                          <th>Saída</th>
                          <th>Efetiva</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dailyRows.map((r) => r ? (
                          <tr key={r.day}>
                            <td>{shortDays[r.day]}</td>
                            {r.off ? (
                              <td colSpan={5} className="text-muted-foreground">
                                Sem jornada da equipe
                              </td>
                            ) : (
                              <>
                                <td>{r.start}</td>
                                <td>{r.breakMinutes}min</td>
                                <td>{shift(r).returnTime}</td>
                                <td>
                                  {r.end}
                                  {shift(r).end >= 1440 && <small> +1 dia</small>}
                                </td>
                                <td className="font-semibold">{duration(shift(r).worked)}</td>
                              </>
                            )}
                          </tr>
                        ) : null)}
                      </tbody>
                    </table>
                  </div>
                  <details className="my-5">
                    <summary className="cursor-pointer text-xs font-semibold">
                      Ajustar horários por dia (para quem trabalha no dia)
                    </summary>
                    <div className="mt-4 space-y-5">
                      {rows.map((r) => (
                        <div key={r.day}>
                          <h3 className="mb-2 text-xs font-semibold">{days[r.day]}</h3>
                          <div className="grid grid-cols-2 gap-3">
                            {(["start", "end", "breakStart"] as const).map((key, i) => (
                              <Field
                                key={key}
                                label={["Entrada", "Saída", "Início do intervalo"][i] ?? key}
                              >
                                <input
                                  type="time"
                                  value={r[key]}
                                  onChange={(e) =>
                                    updateRows((current) =>
                                      current.map((d) =>
                                        d.day === r.day ? { ...d, [key]: e.target.value } : d,
                                      ),
                                    )
                                  }
                                />
                              </Field>
                            ))}
                            <Field label="Intervalo (min)">
                              <input
                                type="number"
                                min="0"
                                max="240"
                                value={r.breakMinutes}
                                onChange={(e) =>
                                  updateRows((current) =>
                                    current.map((d) =>
                                      d.day === r.day
                                        ? { ...d, breakMinutes: Number(e.target.value) }
                                        : d,
                                    ),
                                  )
                                }
                              />
                            </Field>
                          </div>
                          <div className="mt-2">
                            <Choice
                              label="Trabalho em feriado nesta simulação"
                              checked={r.holiday}
                              onChange={(v) =>
                                updateRows((current) =>
                                  current.map((d) => (d.day === r.day ? { ...d, holiday: v } : d)),
                                )
                              }
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </details>
                  <div className={compliance.status === "red" ? "alert-danger" : "alert-warning"}>
                    <div className="mb-2 flex items-center gap-2 font-semibold">
                      <TriangleAlert size={16} />
                      {compliance.status === "red"
                        ? "Incompatibilidade ou risco identificado"
                        : "Conferência documental e sindical pendente"}
                    </div>
                    <p>{compliance.warnings[0]}</p>
                  </div>
                  {(ruleQuery.isError || parameters.isError) && (
                    <div className="alert-danger mt-3">
                      Não foi possível carregar todos os parâmetros da Moura. A conferência está
                      incompleta.
                    </div>
                  )}
                  <details className="mt-5" open={compliance.status === "red"}>
                    <summary className="cursor-pointer text-xs font-semibold">
                      Alertas e análise de descanso (
                      {compliance.risks.length + compliance.warnings.length})
                    </summary>
                    <p className="my-3 text-xs text-muted-foreground">
                      Menor descanso:{" "}
                      {duration(Math.min(...employeeResults.map((item) => item.minRest)))} · Maior
                      repouso: {duration(Math.max(...employeeResults.map((item) => item.maxRest)))}
                    </p>
                    <ul className="space-y-2 text-[11px] leading-5">
                      {compliance.risks.map((w) => (
                        <li key={w} className="text-destructive">
                          • {w}
                        </li>
                      ))}
                      {compliance.warnings.slice(1).map((w) => (
                        <li key={w} className="text-muted-foreground">
                          • {w}
                        </li>
                      ))}
                    </ul>
                  </details>
                  <details className="mt-5">
                    <summary className="cursor-pointer text-xs font-semibold">
                      Fundamentação e limites da simulação
                    </summary>
                    <div className="mt-3 space-y-3 text-[11px] leading-5 text-muted-foreground">
                      {legalSources.map((s) => (
                        <p key={s.reference}>
                          <a href={s.url} target="_blank" rel="noreferrer" className="underline">
                            {s.reference}
                          </a>
                          <br />
                          Referência registrada em {s.updated}. {s.notes}
                        </p>
                      ))}
                      <p>{disclaimer}</p>
                      <p>
                        A estimativa mensal não é divisor salarial. A simulação não valida a
                        vigência de convenções, feriados locais ou regimes especiais.
                      </p>
                    </div>
                  </details>
                  {success && (
                    <p role="status" className="mt-5 text-xs text-success">
                      {success}
                    </p>
                  )}

                </>
              )}
              {error && !leadOpen && (
                <p role="alert" className="mt-4 text-xs text-destructive">
                  {error}
                </p>
              )}
            </div>
            <div className={`panel-footer ${step === 4 ? "result-footer" : ""}`}>
              <Button
                variant="ghost"
                onClick={() => {
                  if (step === 0) {
                    postalRequest.current++;
                    setPostalBusy(false);
                    setPostalError("");
                    setP({ ...initialPlanner });
                    setSuccess("");
                    setReadyReport(null);
                  } else {
                    setStep(step - 1);
                    setError("");
                  }
                }}
              >
                <ArrowLeft />
                {step === 0 ? "Limpar" : "Voltar"}
              </Button>
              {step < 4 ? (
                <Button onClick={next} className="h-11 px-5">
                  {step === 3 ? "Calcular jornada" : "Próxima etapa"}
                  <ArrowRight />
                </Button>
              ) : (
                <Button
                  onClick={() => {
                    if (readyReport) void downloadAndContact();
                    else openLead();
                  }}
                  className="min-h-11 px-4 py-3 whitespace-normal text-center"
                  disabled={
                    !employeeResults.every((item) => item.valid) ||
                    ruleQuery.isPending ||
                    ruleQuery.isError ||
                    parameters.isPending ||
                    parameters.isError
                  }
                >
                  <Download />
                  {readyReport ? "Baixar PDF e abrir WhatsApp" : "Gerar relatório PDF"}
                </Button>
              )}
            </div>
          </section>
          <aside className="right-rail">
            <div className="summary">
              <div className="flex items-center gap-2">
                <CalendarDays size={15} className="text-gold" />
                <h3 className="text-xs font-semibold">Sua jornada, em resumo</h3>
              </div>
              <p className="mt-2 text-[10px] text-muted-foreground">
                Uma visão da escala que estamos construindo.
              </p>
              <div className="week-mini">
                {shortDays.map((d, i) => (
                  <div
                    key={d}
                    className={roster.every((schedule) => schedule.rows[i]?.off) ? "off" : ""}
                  >
                    {d}
                    <span>
                      {roster.every((schedule) => schedule.rows[i]?.off) ? (
                        "—"
                      ) : (
                        <span className="!m-0 !h-auto">
                          <Check size={12} />
                        </span>
                      )}
                    </span>
                  </div>
                ))}
              </div>
              <div className="summary-line">
                <span className="text-muted-foreground">Modelo de escala</span>
                <strong>5 dias + 2 folgas</strong>
              </div>
              <div className="summary-line">
                <span className="text-muted-foreground">Carga semanal</span>
                <strong>{p.hours} horas</strong>
              </div>
              <div className="summary-line">
                <span className="text-muted-foreground">Intervalo diário</span>
                <strong>{p.breakMinutes} minutos</strong>
              </div>
              <div className="summary-line">
                <span className="text-muted-foreground">Folgas</span>
                <strong>
                  {roster.length > 1
                    ? "Distribuídas por funcionário"
                    : roster[0]?.restDays.map((d) => shortDays[d]).join(" e ")}
                </strong>
              </div>
              <div className="mt-5 flex items-center gap-2 rounded bg-warning-soft px-3 py-2.5 text-[9px] font-medium text-warning">
                <Info size={13} /> Sujeita à validação trabalhista
              </div>
            </div>
            <div className="trust">
              <ShieldCheck size={19} className="shrink-0 text-success" />
              <div>
                <strong className="text-foreground">Planejamento com responsabilidade</strong>
                <p className="mt-1">
                  Cálculos precisos, com sinalização de pontos que exigem análise profissional.
                </p>
              </div>
            </div>
            <div className="border-t border-border pt-5">
              <span className="text-[10px] font-semibold text-muted-foreground">
                ASSESSORIA PARA SUA EMPRESA
              </span>
              <p className="mb-4 mt-2 text-xs leading-5">
                Conte com a Moura para dar o próximo passo com segurança.
              </p>
              {parameters.data?.whatsapp ? (
                <Button variant="outline" className="w-full" asChild>
                  <a
                    href={`https://wa.me/${parameters.data.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent("Olá! Realizei a simulação da escala 5x2 no JORNADAI e gostaria de receber orientação da Moura Assessoria para adequação da jornada de trabalho da minha empresa.")}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle />
                    Falar com a Moura
                    <ArrowRight />
                  </a>
                </Button>
              ) : (
                <Button variant="outline" asChild className="w-full">
                  <a href="https://moura.app.br" target="_blank" rel="noreferrer">
                    Conhecer a Moura
                    <ArrowRight />
                  </a>
                </Button>
              )}
            </div>
          </aside>
        </div>
        {step === 4 && parameters.data?.whatsapp && (
          <div className="mt-6 flex justify-center">
            <Button variant="outline" asChild className="h-auto whitespace-normal py-3 text-center">
              <a
                href={`https://wa.me/${parameters.data.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent("Olá! Realizei a simulação da escala 5x2 no JORNADAI e gostaria de receber orientação da Moura Assessoria para adequação da jornada de trabalho da minha empresa.")}`}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle />
                Preciso de ajuda para adequar minha empresa
              </a>
            </Button>
          </div>
        )}
      </main>
      <Footer />
      <Dialog open={leadOpen} onOpenChange={setLeadOpen}>
        <DialogContent className="max-w-md">
          <DialogTitle><BrandName /> · Seu relatório de escala 5×2</DialogTitle>
          <DialogDescription>
            Informe seu contato para identificar o relatório e autorize o registro da simulação pela
            Moura.
          </DialogDescription>
          <form onSubmit={report} className="space-y-4">
            {(["name", "company", "phone", "email"] as const).map((key, i) => (
              <Field key={key} label={["Nome completo", "Empresa", "WhatsApp", "E-mail"][i] ?? key}>
                <input
                  required
                  type={key === "email" ? "email" : key === "phone" ? "tel" : "text"}
                  minLength={key === "phone" ? 10 : 2}
                  value={lead[key]}
                  onChange={(e) => {
                    if (key === "email") setTrialNotice("");
                    setLead({ ...lead, [key]: e.target.value });
                  }}
                  {...(key === "email"
                    ? { onBlur: (e: React.FocusEvent<HTMLInputElement>) => void verifyTrial(e.target.value) }
                    : {})}
                />
              </Field>
            ))}
            <Choice
              label="Autorizo a Moura a guardar meus dados e esta simulação para emitir o relatório e entrar em contato sobre orientação de jornada."
              checked={consent}
              onChange={setConsent}
            />
            <p className="text-[10px] leading-5 text-muted-foreground">
              Seus dados não são públicos. Para solicitar acesso ou exclusão, contate a Moura em
              moura.app.br.
            </p>
            {compliance.status === "red" && (
              <p className="text-xs text-destructive">
                O relatório incluirá os riscos identificados e não representa aprovação da escala.
              </p>
            )}
            {leadOpen && trialAlert}
            {error && !trialNotice && (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" disabled={!consent || busy || !!trialNotice} className="h-11 w-full">
              <Download />
              {busy ? "Preparando PDF e WhatsApp…" : "Preparar meu PDF e WhatsApp"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
