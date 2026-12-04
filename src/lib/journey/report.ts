import { generateRosterCycle, rosterCoverage } from "./roster";
import type { Planner } from "./model";
import { days, shortDays } from "./model";
import { calculate, calculateCycleRest, duration, generateSchedule, shift } from "./calculator";
import { checkCompliance, disclaimer, legalSources } from "./compliance";
import { businessLabel } from "./business";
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
  const cycleRests = schedules.map((_, index) =>
    calculateCycleRest(cycle.map((week) => week[index]?.rows ?? [])),
  );
  const employeeResults = cycle
    .flat()
    .map((schedule) => calculate(schedule.rows, p.hours, monthlyFactor));
  const result = employeeResults[0] ?? calculate(template, p.hours, monthlyFactor);
  const compliance = verified ?? checkCompliance({ ...p, rows: template });
  const rows = [...template].sort((a, b) => a.day - b.day);
  const weeklyTotals = employeeResults.map((item) => item.total);
  const monthlyTotals = employeeResults.map((item) => item.monthly);
  const averageTotals = employeeResults.map((item) => item.average);
  const totalLabel = weeklyTotals.every((total) => total === weeklyTotals[0])
    ? duration(result.total)
    : `${duration(Math.min(...weeklyTotals))} a ${duration(Math.max(...weeklyTotals))}`;
  const monthlyLabel = monthlyTotals.every((total) => total === monthlyTotals[0])
    ? duration(result.monthly)
    : `${duration(Math.min(...monthlyTotals))} a ${duration(Math.max(...monthlyTotals))}`;
  const averageLabel = averageTotals.every((total) => total === averageTotals[0])
    ? duration(result.average)
    : `${duration(Math.min(...averageTotals))} a ${duration(Math.max(...averageTotals))}`;
  const coverage = rosterCoverage(schedules, p.businessDays);
  const uncovered = coverage.filter((day) => day.working === 0);
  const dailyRows = Array.from({ length: 7 }, (_, day) => {
    const working = schedules.find((schedule) => !schedule.rows[day]?.off)?.rows[day];
    return working ?? rows.find((row) => row.day === day);
  });
  const ink: [number, number, number] = [34, 34, 32];
  const gold: [number, number, number] = [191, 157, 82];
  const paper: [number, number, number] = [255, 255, 255];
  const line: [number, number, number] = [190, 190, 185];
  let y = 0;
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
    const robotX = aiPosition + aiWidth + 2.5;
    doc.roundedRect(robotX, 11.4, 5.5, 4.5, 0.6, 0.6, "S");
    doc.line(robotX + 2.75, 11.4, robotX + 2.75, 9.8);
    doc.circle(robotX + 2.75, 9.5, 0.3, "S");
    doc.circle(robotX + 1.6, 13.2, 0.3, "S");
    doc.circle(robotX + 3.9, 13.2, 0.3, "S");
    doc.line(robotX + 1.8, 14.6, robotX + 3.7, 14.6);
    doc.line(robotX - 0.7, 12.5, robotX - 0.7, 14.5);
    doc.line(robotX + 6.2, 12.5, robotX + 6.2, 14.5);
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
    options: { fontSize?: number; firstWidth?: number } = {},
  ) {
    if (y > doc.internal.pageSize.getHeight() - 45) {
      const landscape = doc.internal.pageSize.getWidth() > 220;
      doc.addPage("a4", landscape ? "landscape" : "portrait");
      header(landscape ? "Escala sugerida por funcionário" : "Resultado da análise de jornada 5x2");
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
        cellPadding: 2.4,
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
        if (doc.internal.pageSize.getWidth() < 220) header("Resultado da análise de jornada 5x2");
        else header("Escala sugerida por funcionário");
      },
    });
    const finalY = (doc as typeof doc & { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY;
    y = (finalY ?? y) + 5;
  }

  header("Resultado da análise de jornada 5x2");
  const address = [
    p.street,
    p.addressNumber,
    p.neighborhood,
    [p.city, p.state].filter(Boolean).join(" / "),
    p.cep,
  ]
    .filter(Boolean)
    .join(", ");
  table(
    ["Identificação", "Informações fornecidas"],
    [
      [
        "Empresa / atividade",
        [p.company || "Não informada", p.activity].filter(Boolean).join(" | "),
      ],
      ...(address ? [["Endereço", address]] : []),
      [
        "Responsável / contato",
        [p.responsible, p.email, p.phone].filter(Boolean).join(" | ") || "Não informado",
      ],
      [
        "Equipe / contrato",
        `${schedules.length} funcionário(s) | ${p.hours}h semanais por funcionário`,
      ],
      ["Funcionamento", `${businessLabel(p)} | ${p.businessDays.map((day) => days[day]).join(", ")}`],
      [
        "Organização das folgas",
        p.restMode === "weekly"
          ? `Rodízio semanal | ciclo de ${cycle.length} semana(s)`
          : "Folgas fixas e distribuídas",
      ],
    ],
    { fontSize: 8.5, firstWidth: 43 },
  );

  table(
    ["Resultado calculado", "Por funcionário"],
    [
      ["Jornada contratual / calculada", `${p.hours}h00 / ${totalLabel} por semana`],
      [
        "Diferença para o contrato",
        weeklyTotals.every((total) => total === weeklyTotals[0])
          ? result.difference === 0
            ? "0h00 - carga contratual atendida no cálculo"
            : `${duration(result.difference)} ${result.difference < 0 ? "excedentes" : "faltantes"}`
          : "As cargas variam conforme os ajustes por dia; consulte a coluna Semana da escala.",
      ],
      [
        "Dias de trabalho / folgas",
        schedules.length > 1
          ? "5 dias de trabalho por funcionário | folgas distribuídas na escala individual"
          : `${result.workingDays} dias de trabalho | ${result.offDays.map((d) => days[d]).join(" e ")}`,
      ],
      [
        "Média diária / mensal estimada",
        `${averageLabel} / ${monthlyLabel} (fator ${monthlyFactor}; não é divisor salarial)`,
      ],
      [
        "Descanso entre jornadas / repouso semanal",
        `${duration(Math.min(...cycleRests.map((item) => item.minRest)))} mínimo / ${duration(Math.max(...cycleRests.map((item) => item.maxRest)))} maior repouso contínuo no ciclo`,
      ],
      [
        "Trabalho noturno (horas de relógio)",
        `${duration(Math.min(...employeeResults.map((item) => item.night)))} a ${duration(Math.max(...employeeResults.map((item) => item.night)))}`,
      ],
    ],
    { fontSize: 8.5, firstWidth: 70 },
  );

  table(
    ["Dia", "Entrada", "Intervalo", "Retorno", "Saída", "Efetiva"],
    dailyRows.flatMap((row) => {
      if (!row) return [];
      const s = shift(row);
      return [
        row.off
          ? [days[row.day] ?? "", "Sem jornada da equipe", "-", "-", "-", "0h00"]
          : [
              days[row.day] ?? "",
              row.start,
              row.breakMinutes > 0
                ? `${row.breakStart} (${row.breakMinutes} min)`
                : "Sem intervalo",
              row.breakMinutes > 0 ? s.returnTime : "-",
              `${row.end}${s.end >= 1440 ? " (+1 dia)" : ""}`,
              duration(s.worked),
            ],
      ];
    }),
    { fontSize: 8.5, firstWidth: 32 },
  );

  table(
    ["Dia de funcionamento", "Trabalhando", "De folga"],
    coverage.map((day) => [
      days[day.day] ?? "",
      `${day.working} funcionário(s)${day.working === 0 ? " - SEM COBERTURA" : ""}`,
      `${day.resting} funcionário(s)`,
    ]),
    { fontSize: 8.5, firstWidth: 70 },
  );

  table(
    ["Conclusão da análise", "Alertas e providências"],
    [
      [
        compliance.status === "red"
          ? "Risco ou incompatibilidade identificado"
          : "Conferência documental pendente",
        compliance.status === "red"
          ? "Revisar os riscos abaixo antes de aplicar a escala."
          : "A simulação permanece sujeita à validação contratual e sindical.",
      ],
      ...compliance.risks.map((text) => ["RISCO", text]),
      ...compliance.warnings.map((text) => ["CONFERIR", text]),
    ],
    { fontSize: 8, firstWidth: 43 },
  );

  table(
    ["Referências e limites", "Registro"],
    [
      ...legalSources.map((s) => [s.reference, `${s.url}\nRegistro: ${s.updated}. ${s.notes}`]),
      ["Ressalva", `${disclaimer} Não constitui homologação jurídica ou cálculo de remuneração.`],
    ],
    { fontSize: 7.5, firstWidth: 43 },
  );

  for (const [weekIndex, weekSchedules] of cycle.entries()) {
    const weekCoverage = rosterCoverage(weekSchedules, p.businessDays);
    doc.addPage("a4", "landscape");
    header(`Escala sugerida - Semana ${weekIndex + 1} de ${cycle.length}`);
    table(
      ["Empresa", "Jornada semanal por funcionário", "Folgas"],
      [
        [
          p.company || "Não informada",
          `${totalLabel} calculadas | contrato ${p.hours}h`,
          schedules.length > 1
            ? "Distribuídas individualmente na tabela abaixo"
            : result.offDays.map((d) => days[d]).join(" e "),
        ],
      ],
      { fontSize: 9 },
    );
    table(
      ["Funcionário", ...rows.map((row) => shortDays[row.day] ?? ""), "Semana"],
      weekSchedules.map((schedule) => [
        schedule.name,
        ...schedule.rows.map((row) =>
          row.off
            ? "FOLGA"
            : `${row.start} - ${row.end}${shift(row).end >= 1440 ? " (+1)" : ""}\n${row.breakMinutes > 0 ? `Pausa\n${row.breakStart} - ${shift(row).returnTime}` : "Sem intervalo"}\n${duration(shift(row).worked)} efetivas`,
        ),
        duration(calculate(schedule.rows, p.hours, monthlyFactor).total),
      ]),
      { fontSize: 9, firstWidth: 40 },
    );
    table(
      ["Dia de funcionamento", "Trabalhando", "De folga"],
      weekCoverage.map((day) => [
        days[day.day] ?? "",
        `${day.working}${day.working === 0 ? " - SEM COBERTURA" : ""}`,
        String(day.resting),
      ]),
      { fontSize: 8 },
    );
    table(
      ["Observações da escala"],
      [
        [
          `Horários correspondem à semana simulada. (+1) indica saída no dia seguinte. Intervalos não integram a jornada efetiva. As folgas estão distribuídas por funcionário; a tabela de cobertura indica a equipe disponível em cada dia. ${uncovered.length ? `Sem cobertura: ${uncovered.map((day) => days[day.day]).join(", ")}.` : "Todos os dias de funcionamento têm ao menos um funcionário escalado."}`,
        ],
        [
          p.restMode === "weekly"
            ? `Rodízio de ${cycle.length} semana(s). Após a semana ${cycle.length}, retornar à semana 1. Dias fechados permanecem de folga; as transições exigem conferência dos alertas da análise.`
            : "A distribuição apresentada é fixa nesta semana e não representa rodízio automático entre semanas.",
        ],
        [
          `${compliance.status === "red" ? "Há riscos identificados na análise. " : ""}${disclaimer}`,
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
    doc.text("Titularidade e criação: Moura Assessoria Empresarial | moura.app.br | (21) 2070-6931", 14, height - 6);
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
