import { rosterNames } from "./roster";
import type { Planner } from "./model";
import { days } from "./model";
import { calculate, duration, shift } from "./calculator";
import { checkCompliance, disclaimer, legalSources } from "./compliance";
export async function downloadReport(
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
  const doc = new jsPDF();
  const result = calculate(p.rows, p.hours, monthlyFactor),
    compliance = verified ?? checkCompliance(p);
  const ink: [number, number, number] = [34, 34, 32],
    gold: [number, number, number] = [191, 157, 82];
  doc.setFillColor(...ink);
  doc.rect(0, 0, 210, 297, "F");
  doc.setTextColor(...gold);
  doc.setFont("times", "bold");
  doc.setFontSize(42);
  doc.text("MOURA", 22, 54);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("ASSESSORIA EMPRESARIAL", 23, 65);
  doc.setDrawColor(...gold);
  doc.line(22, 85, 188, 85);
  doc.setTextColor(255);
  doc.setFontSize(27);
  doc.text("Planejamento de jornada", 22, 114);
  doc.text("Escala 5x2", 22, 129);
  doc.setFontSize(11);
  doc.text(doc.splitTextToSize(p.company || "Empresa não informada", 166), 22, 155);
  doc.text(`Equipe: ${rosterNames(p).length} funcionário(s)`, 22, 178);
  doc.setTextColor(...gold);
  doc.text("RELATÓRIO DE SIMULAÇÃO", 22, 231);
  doc.setTextColor(220);
  doc.setFontSize(9);
  doc.text(`Simulação: ${id}`, 22, 247);
  doc.text(`Emissão: ${new Date(date).toLocaleString("pt-BR")}`, 22, 257);
  doc.text("moura.app.br", 22, 279);
  doc.addPage();
  doc.setTextColor(...ink);
  doc.setFontSize(19);
  doc.text("Diagnóstico da jornada", 18, 25);
  autoTable(doc, {
    startY: 35,
    theme: "plain",
    body: [
      ["Empresa", p.company || "Não informada"],
      ["Atividade", p.activity || "Não informada"],
      [
        "CEP / endereço",
        `${p.cep || "Não informado"} | ${p.street || "Não informado"}, ${p.addressNumber || "s/n"} | ${p.neighborhood || ""}`,
      ],
      ["Localidade", `${p.city} / ${p.state}`],
      ["Responsável", `${p.responsible} | ${p.email} | ${p.phone}`],
      ["Funcionários", rosterNames(p).join("; ")],
      ["Jornada contratual", `${p.hours}h semanais`],
      ["Carga contratual / calculada", `${p.hours}h / ${duration(result.total)}`],
      [
        "Média por dia / mensal estimada",
        `${duration(result.average)} / ${duration(result.monthly)} (fator ${monthlyFactor}; não é divisor salarial)`,
      ],
      [
        "Diferença",
        `${duration(result.difference)} ${result.difference < 0 ? "excedentes" : "faltantes"}`,
      ],
    ],
    styles: { fontSize: 9, cellPadding: 3 },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 67 } },
    margin: { left: 18, right: 18 },
  });
  doc.addPage();
  doc.setFontSize(19);
  doc.text("Escala sugerida por funcionário", 18, 25);
  autoTable(doc, {
    startY: 36,
    head: [["Funcionário", ...p.rows.map((r) => days[r.day]?.slice(0, 3) ?? ""), "Semana"]],
    body: rosterNames(p).map((name) => [
      name,
      ...p.rows.map((r) =>
        r.off
          ? "Folga"
          : `${r.start}–${r.end}${shift(r).end >= 1440 ? " (+1)" : ""}\n${r.breakMinutes > 0 ? `Intervalo: ${r.breakStart}–${shift(r).returnTime}` : "Sem intervalo"}`,
      ),
      duration(result.total),
    ]),
    headStyles: { fillColor: ink, textColor: 255 },
    styles: { fontSize: 7, cellPadding: 2 },
    columnStyles: { 0: { cellWidth: 30 } },
    margin: { left: 10, right: 10 },
  });
  doc.addPage();
  doc.setFontSize(19);
  doc.text("Quadro semanal proposto", 18, 25);
  autoTable(doc, {
    startY: 36,
    head: [["Dia", "Entrada", "Intervalo", "Retorno", "Saída", "Efetiva"]],
    body: p.rows.map((r) => {
      const s = shift(r);
      return r.off
        ? [days[r.day] ?? "", "Folga", "—", "—", "—", "—"]
        : [
            days[r.day] ?? "",
            r.start,
            `${r.breakStart} (${r.breakMinutes}min)`,
            s.returnTime,
            `${r.end}${s.end >= 1440 ? " (+1 dia)" : ""}`,
            duration(s.worked),
          ];
    }),
    headStyles: { fillColor: ink, textColor: 255 },
    styles: { fontSize: 9, cellPadding: 4 },
    margin: { left: 18, right: 18 },
  });
  doc.setFontSize(12);
  doc.text("Demonstrativo matemático", 18, 145);
  doc.setFontSize(10);
  doc.text(
    [
      "Jornada efetiva = saída - entrada - intervalo não trabalhado.",
      `Total semanal = soma das jornadas efetivas = ${duration(result.total)}.`,
      `Descanso mínimo entre jornadas: ${duration(result.minRest)}.`,
      `Maior repouso contínuo semanal: ${duration(result.maxRest)}.`,
      `Tempo noturno de relógio: ${duration(result.night)}.`,
      `Folgas: ${result.offDays.map((d) => days[d]).join(" e ")}.`,
    ],
    18,
    158,
    { lineHeightFactor: 1.6 },
  );
  doc.addPage();
  doc.setFontSize(19);
  doc.text("Conferência e pendências", 18, 25);
  autoTable(doc, {
    startY: 36,
    head: [["Classificação", "Observação"]],
    body: [
      ...compliance.risks.map((text) => ["RISCO", text]),
      ...compliance.warnings.map((text) => ["CONFERIR", text]),
    ],
    headStyles: { fillColor: ink },
    styles: { fontSize: 9, cellPadding: 4 },
    margin: { left: 18, right: 18 },
  });
  doc.addPage();
  doc.setFontSize(19);
  doc.text("Referências e ressalvas", 18, 25);
  autoTable(doc, {
    startY: 36,
    head: [["Referência normativa", "Fonte e registro"]],
    body: legalSources.map((s) => [
      s.reference,
      `${s.url}\nReferência registrada em ${s.updated}.\n${s.notes}`,
    ]),
    headStyles: { fillColor: ink },
    styles: { fontSize: 9, cellPadding: 5 },
    margin: { left: 18, right: 18 },
  });
  doc.setFontSize(10);
  doc.text(doc.splitTextToSize(disclaimer, 174), 18, 205, { lineHeightFactor: 1.6 });
  doc.text("Não constitui homologação jurídica ou cálculo de remuneração.", 18, 250);
  for (let page = 2; page <= doc.getNumberOfPages(); page++) {
    doc.setPage(page);
    doc.setTextColor(130);
    doc.setFontSize(8);
    doc.text("MOURA ASSESSORIA EMPRESARIAL • moura.app.br", 18, 286);
    doc.text(`${page} / ${doc.getNumberOfPages()}`, 185, 286);
  }
  doc.save(`Moura-escala-5x2-${id.slice(0, 8)}.pdf`);
}
