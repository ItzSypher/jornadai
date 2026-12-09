import { coverageGapLabel, generateRosterCycle, rosterCoverage } from "./roster";
import type { Planner } from "./model";
import { days, shortDays } from "./model";
import { calculate, duration, generateSchedule, shift } from "./calculator";
import { checkCompliance, pendingText, legalSources } from "./compliance";
import { businessLabel } from "./business";
import { reportAdjustments, reportMonth } from "./report-data";
import { downloadBlob } from "../download";

/** A4 print report: the computed analysis first, then a full-width named roster. */
export async function createReport(
  p: Planner,
  id: string,
  date: string,
  monthlyFactor = 5,
  verified?: ReturnType<typeof checkCompliance>,
) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ format: "a4", orientation: "portrait" });
  const template = p.rows.length === 7 ? p.rows : generateSchedule(p);
  const cycle = generateRosterCycle({ ...p, rows: template });
  const schedules = cycle[0] ?? [];
  const compliance = verified ?? checkCompliance({ ...p, rows: template });
  const results = cycle.flat().map((schedule) => calculate(schedule.rows, p.hours, monthlyFactor));
  const totals = results.map((result) => result.total);
  const totalLabel =
    new Set(totals).size === 1
      ? duration(totals[0] ?? 0)
      : `${duration(Math.min(...totals))} a ${duration(Math.max(...totals))}`;
  const ink: [number, number, number] = [34, 34, 32];
  const gold: [number, number, number] = [191, 157, 82];
  const paper: [number, number, number] = [255, 255, 255];
  const line: [number, number, number] = [190, 190, 185];
  let y = 0;
  let pageTitle = "Resumo da jornada sugerida";
  const headedPages = new Set<number>();

  function header(title: string) {
    const pageNumber = doc.getCurrentPageInfo().pageNumber;
    if (headedPages.has(pageNumber)) return;
    headedPages.add(pageNumber);
    const width = doc.internal.pageSize.getWidth();
    doc.setTextColor(...ink);
    doc.setFont("times", "bold");
    doc.setFontSize(23);
    doc.text("JORNAD", 14, 17);
    const aiPosition = 14 + doc.getTextWidth("JORNAD");
    doc.setTextColor(...gold);
    doc.text("AI", aiPosition, 17);
    const aiWidth = doc.getTextWidth("AI");
    doc.setDrawColor(...gold);
    doc.setLineWidth(0.45);
    doc.line(aiPosition, 18.2, aiPosition + aiWidth, 18.2);
    doc.setTextColor(...ink);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text("o seu gerenciador de jornada", 14, 23);
    doc.text("moura.app.br", width - 14, 17, { align: "right" });
    doc.setDrawColor(...gold);
    doc.setLineWidth(0.6);
    doc.line(14, 28, width - 14, 28);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text(title, 14, 38);
    y = 44;
  }

  // Every block follows the preceding table, including automatic page breaks.
  function table(
    head: string[],
    body: string[][],
    options: { fontSize?: number; firstWidth?: number; padding?: number } = {},
  ) {
    if (y > doc.internal.pageSize.getHeight() - 45) {
      const landscape = doc.internal.pageSize.getWidth() > 220;
      doc.addPage("a4", landscape ? "landscape" : "portrait");
      header(pageTitle);
    }
    autoTable(doc, {
      startY: y,
      head: [head],
      body,
      theme: "grid",
      margin: { left: 14, right: 14, top: 44, bottom: 18 },
      styles: {
        font: "helvetica",
        fontSize: options.fontSize ?? 9,
        cellPadding: options.padding ?? 2.4,
        textColor: ink,
        fillColor: paper,
        lineColor: line,
        lineWidth: 0.15,
        overflow: "linebreak",
        valign: "middle",
      },
      headStyles: { fillColor: paper, textColor: ink, fontStyle: "bold" },
      columnStyles: options.firstWidth ? { 0: { cellWidth: options.firstWidth } } : {},
      rowPageBreak: "avoid",
      didDrawPage: () => {
        header(pageTitle);
      },
    });
    const finalY = (doc as typeof doc & { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY;
    y = (finalY ?? y) + 5;
  }

  header(pageTitle);
  table(
    ["Parâmetro", "Resumo"],
    [
      [
        "Empresa / atividade",
        [p.company || "Não informada", p.activity].filter(Boolean).join(" | "),
      ],
      [
        "Funcionamento",
        `${businessLabel(p)} | ${p.businessDays.map((day) => shortDays[day]).join(", ")}`,
      ],
      [
        "Equipe / jornada 5x2",
        `${schedules.length} funcionário(s) | contrato ${duration(p.hours * 60)} por semana | sugerida ${totalLabel}`,
      ],
      [
        "Folgas",
        cycle.length > 1
          ? `Rodízio de ${cycle.length} semanas; após a última, retornar à semana 1.`
          : "Duas folgas por funcionário, conforme a escala nominal.",
      ],
    ],
    { firstWidth: 43 },
  );
  table(
    ["Análise para decisão", "Providências antes de aplicar"],
    [
      [
        compliance.status === "red" ? "Revisão necessária" : "Validação documental pendente",
        pendingText,
      ],
      ...compliance.risks.map((text) => ["RISCO", text]),
      ...compliance.warnings
        .filter((text) => text !== pendingText)
        .map((text) => ["CONFERIR", text]),
      [
        "Referências",
        legalSources.map((source) => `${source.reference} (registro ${source.updated})`).join("; "),
      ],
    ],
    { fontSize: 8, firstWidth: 43 },
  );

  const month = reportMonth(cycle, date);
  pageTitle = `Escala mensal - ${month.label}`;
  doc.addPage("a4", "landscape");
  header(pageTitle);
  table(
    ["Empresa", "Referência"],
    [[p.company || "Não informada", "Mês da emissão | semana de segunda a domingo | rodízio iniciado na semana que contém o dia 1"]],
    { fontSize: 8, firstWidth: 38 },
  );
  table(
    ["Funcionário / semana", ...shortDays],
    month.weeks.flatMap((week) => [
      [
        `Semana ${week.number} | rodízio ${week.cycleWeek}`,
        ...week.dates.map((day) => day === null ? "-" : `${String(day).padStart(2, "0")}`),
      ],
      ...week.schedules.map((schedule) => [
        schedule.name,
        ...week.dates.map((dateOfMonth, day) => {
          if (dateOfMonth === null) return "-";
          const row = schedule.rows.find((item) => item.day === day);
          return !row || row.off
            ? "FOLGA"
            : `${row.start} - ${row.end}${shift(row).end >= 1440 ? " (+1)" : ""}\n${duration(shift(row).worked)} efetivas`;
        }),
      ]),
    ]),
    { fontSize: 8, firstWidth: 48, padding: 1.2 },
  );

  for (const [weekIndex, weekSchedules] of cycle.entries()) {
    pageTitle = `Jornada sugerida - Semana ${weekIndex + 1} de ${cycle.length}`;
    doc.addPage("a4", "landscape");
    header(pageTitle);
    table(
      ["Empresa", "Contrato semanal", "Organização"],
      [
        [
          p.company || "Não informada",
          `${duration(p.hours * 60)} por funcionário`,
          `Escala 5x2 | Semana ${weekIndex + 1} de ${cycle.length}`,
        ],
      ],
    );
    table(
      ["Funcionário", "Horas semanais", "Mensal estimado", "Dias trabalhados"],
      weekSchedules.map((schedule) => {
        const result = calculate(schedule.rows, p.hours, monthlyFactor);
        return [
          schedule.name,
          duration(result.total),
          duration(result.monthly),
          `${result.workingDays} dias | ${schedule.rows
            .filter((row) => !row.off)
            .map((row) => `${shortDays[row.day]} ${duration(shift(row).worked)}`)
            .join(" | ")}`,
        ];
      }),
      { fontSize: 8, firstWidth: 38 },
    );
    table(
      ["Funcionário", ...shortDays, "Semana / diferença"],
      weekSchedules.map((schedule) => {
        const result = calculate(schedule.rows, p.hours, monthlyFactor);
        return [
          schedule.name,
          ...Array.from({ length: 7 }, (_, day) => {
            const row = schedule.rows.find((item) => item.day === day);
            return !row || row.off
              ? "FOLGA"
              : `${row.start} - ${row.end}${shift(row).end >= 1440 ? " (+1)" : ""}`;
          }),
          `${duration(result.total)}\n${result.difference === 0 ? "Contrato atendido" : `${duration(result.difference)} ${result.difference < 0 ? "excedentes" : "faltantes"}`}`,
        ];
      }),
      { fontSize: 8.5, firstWidth: 38 },
    );
    table(
      [
        "Funcionário",
        "Dias de trabalho",
        "Entrada",
        "Início intervalo",
        "Pausa",
        "Retorno",
        "Saída",
        "Efetiva / dia",
      ],
      reportAdjustments(weekSchedules).map(({ name, days: workDays, row, minutes }) => {
        const computed = shift(row);
        const returnNextDay = computed.breakStart + row.breakMinutes >= 1440;
        return [
          name,
          workDays.map((day) => shortDays[day] ?? "").join(", "),
          row.start,
          row.breakMinutes > 0
            ? `${row.breakStart}${computed.breakStart >= 1440 ? " (+1)" : ""}`
            : "-",
          row.breakMinutes > 0 ? `${row.breakMinutes} min` : "Sem intervalo",
          row.breakMinutes > 0 ? `${computed.returnTime}${returnNextDay ? " (+1)" : ""}` : "-",
          `${row.end}${computed.end >= 1440 ? " (+1)" : ""}`,
          duration(minutes),
        ];
      }),
      { fontSize: 8.5, firstWidth: 38 },
    );
    const coverage = rosterCoverage(weekSchedules, p);
    table(
      ["Cobertura diária da equipe", "Observação"],
      [
        [
          coverage
            .map(
              (day) =>
                `${shortDays[day.day]}: ${day.working} trabalhando / ${day.resting} de folga | ${day.covered ? "expediente coberto" : `SEM COBERTURA ${day.gaps.map(coverageGapLabel).join(", ")}`}`,
            )
            .join("; "),
          "Cobertura por horário, incluindo intervalos. Picos de movimento são organização interna. (+1): dia seguinte.",
        ],
      ],
      { fontSize: 8 },
    );
  }

  const emitted = new Date(date).toLocaleString("pt-BR");
  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page);
    const width = doc.internal.pageSize.getWidth();
    const height = doc.internal.pageSize.getHeight();
    doc.setDrawColor(...line);
    doc.setLineWidth(0.15);
    doc.line(14, height - 14, width - 14, height - 14);
    doc.setTextColor(...ink);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.text(`Simulação ${id} | Emissão ${emitted}`, 14, height - 10);
    doc.setFontSize(6);
    doc.text(
      "Titularidade e criação: Moura Assessoria Empresarial | moura.app.br | (21) 2070-6931",
      14,
      height - 6,
    );
    doc.text(`${page} / ${pageCount}`, width - 14, height - 9, { align: "right" });
  }
  return doc;
}

export async function downloadReport(
  p: Planner,
  id: string,
  date: string,
  monthlyFactor = 5,
  verified?: ReturnType<typeof checkCompliance>,
) {
  const doc = await createReport(p, id, date, monthlyFactor, verified);
  downloadBlob(doc.output("blob"), `JORNADAI-escala-5x2-${id.slice(0, 8)}.pdf`);
}
