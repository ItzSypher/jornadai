import { calculate, calculateCycleRest, shift } from "./calculator";
import { businessWindow } from "./business";
import { days, type Planner } from "./model";
import { coverageGapLabel, generateRosterCycle, rosterCoverage } from "./roster";
export const pendingText =
  "Enquadramento sindical pendente de confirmação. A simulação matemática não representa homologação jurídica da jornada.";
export const disclaimer =
  "Este relatório apresenta uma simulação de organização de jornada, baseada nas informações fornecidas pelo usuário. Sua aplicação depende da conferência do contrato de trabalho, da legislação vigente e dos instrumentos coletivos aplicáveis.";
export const legalSources = [
  {
    reference: "Constituição Federal, art. 7º, XIII e XV",
    url: "https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm",
    updated: "2026-12-03",
    notes: "Limites gerais de jornada e repouso semanal. Confirmar compensação e categoria.",
  },
  {
    reference: "CLT, arts. 58, 59, 66, 67 e 71",
    url: "https://www.planalto.gov.br/ccivil_03/decreto-lei/del5452.htm",
    updated: "2026-12-03",
    notes:
      "Jornada, compensação, descanso de 11h, repouso de 24h e intervalos gerais. Exceções dependem de documentação.",
  },
  {
    reference: "CLT, arts. 73 e 611-A, III",
    url: "https://www.planalto.gov.br/ccivil_03/decreto-lei/del5452.htm",
    updated: "2026-12-03",
    notes:
      "Trabalho noturno urbano e negociação de intervalo. Hora noturna reduzida e adicionais não integram este cálculo de tempo de relógio.",
  },
];
export type LaborRule = {
  title: string;
  kind: string;
  minutes: number;
  reference: string;
  source_url: string;
  updated_on: string;
};
export function checkCompliance(p: Planner, rules: LaborRule[] = []) {
  const cycle = generateRosterCycle(p);
  const schedules = cycle.flat();
  const cycleRests = (cycle[0] ?? []).map((_, index) =>
    calculateCycleRest(cycle.map((week) => week[index]?.rows ?? [])),
  );
  const results = schedules.map((schedule) => calculate(schedule.rows, p.hours));
  const fallback = calculate(p.rows, p.hours);
  const risks: string[] = [];
  const warnings: string[] = [
    pendingText,
    "Contrato, compensação e instrumentos coletivos devem ser conferidos pelo RH ou contador.",
  ];
  if (results.some((result) => !result.valid) || (!results.length && !fallback.valid))
    risks.push(
      "Horário ou intervalo incompatível: o intervalo precisa estar dentro da jornada e a jornada efetiva deve ser positiva.",
    );
  if (results.some((result) => result.workingDays !== 5))
    risks.push("A escala 5x2 deve ter cinco dias de trabalho e duas folgas.");
  if (results.some((result) => result.difference < 0))
    risks.push(
      "A jornada calculada excede a carga contratual. Avaliar horas extras ou compensação.",
    );
  if (results.some((result) => result.difference > 0))
    warnings.push("A jornada calculada é inferior à carga contratual.");
  if (results.some((result) => result.total > 2640))
    risks.push(
      "Total superior ao limite geral de 44 horas semanais (CF, art. 7º, XIII). Conferir regime específico.",
    );
  if (cycleRests.some((result) => result.minRest < 660))
    risks.push("Descanso entre jornadas inferior a 11 horas (CLT, art. 66).");
  if (results.some((result) => result.maxRest < 1440))
    risks.push("Não foi identificado repouso contínuo de 24 horas (CLT, art. 67).");
  if (cycleRests.some((result) => result.maxConsecutive > 6))
    risks.push(
      "Rodízio: há mais de seis dias consecutivos de trabalho na transição entre semanas; revisar o repouso semanal (CF, art. 7º, XV; CLT, art. 67).",
    );
  if (new Set(results.map((result) => result.total)).size > 1)
    warnings.push(
      "Os ajustes por dia geram cargas semanais diferentes entre os funcionários; confira a coluna Semana.",
    );
  for (const schedule of schedules) {
    for (const row of schedule.rows.filter((item) => !item.off)) {
      const s = shift(row);
      if (s.worked > 600)
        risks.push(
          `${days[row.day]}: jornada acima de 10 horas. Conferir regime e limites de prorrogação (CLT, art. 59).`,
        );
      else if (s.worked > 480)
        warnings.push(
          `${days[row.day]}: jornada superior a 8h; depende de compensação válida (CF, art. 7º, XIII; CLT, art. 59).`,
        );
      if (s.worked > 360 && row.breakMinutes < 60)
        warnings.push(
          `${days[row.day]}: intervalo inferior a 1h; redução exige fundamento aplicável (CLT, arts. 71 e 611-A, III).`,
        );
      if (s.worked > 240 && s.worked <= 360 && row.breakMinutes < 15)
        risks.push(
          `${days[row.day]}: intervalo inferior a 15 minutos para jornada superior a 4h e até 6h (CLT, art. 71, §1º).`,
        );
      if (row.breakMinutes > 120)
        warnings.push(
          `${days[row.day]}: intervalo acima de 2h exige conferência documental (CLT, art. 71).`,
        );
      if (row.day === 6 || row.holiday)
        warnings.push(
          `${days[row.day]}: trabalho em domingo ou feriado exige conferência das regras da atividade e compensação.`,
        );
      if (!p.businessDays.includes(row.day))
        warnings.push(`${days[row.day]}: jornada em dia sem funcionamento informado.`);
      if (p.operatingMode !== "24h") {
        const { open, close } = businessWindow(p, row.day);
        let start = s.start,
          end = s.end;
        if (start < open && close > 1440) {
          start += 1440;
          end += 1440;
        }
        if (start < open || end > close)
          warnings.push(`${days[row.day]}: jornada fora do horário de funcionamento.`);
      }
    }
  }
  if (results.some((result) => result.night > 0))
    warnings.push(
      "Há trabalho entre 22h e 5h. Conferir categoria, hora noturna reduzida e adicionais (CLT, art. 73); totais exibidos são horas de relógio.",
    );
  if (p.continuous && (p.breakMinutes > 0 || p.coverage))
    warnings.push(
      "Atendimento contínuo: conferir cobertura de intervalos e folgas por outros funcionários.",
    );
  if (p.operatingMode === "24h")
    warnings.push(
      "Funcionamento 24 horas: a escala apresentada não garante cobertura de todos os turnos. Conferir equipe por horário, intervalos e trabalho noturno antes de aplicar.",
    );
  const uncovered = cycle
    .flatMap((week, weekIndex) =>
      rosterCoverage(week, p)
        .filter((day) => !day.covered)
        .map((day) => ({ ...day, weekIndex })),
    );
  if (uncovered.length)
    risks.push(
      `Cobertura sem funcionário: ${uncovered
        .slice(0, 8)
        .map(
          (day) =>
            `${days[day.day]}${cycle.length > 1 ? ` (semana ${day.weekIndex + 1})` : ""} ${day.gaps.map(coverageGapLabel).join(", ")}`,
        )
        .join("; ")}. Ajuste a equipe, os horários ou o funcionamento; a organização de picos é interna.`,
    );
  if (p.regime !== "CLT")
    warnings.push("Regime diferente de CLT: referências gerais podem não se aplicar.");
  if (p.restMode === "alternating")
    warnings.push(
      "Folgas alternadas: a semana exibida não valida a rotação; conferir todas as semanas e permissões aplicáveis.",
    );
  if (p.restMode === "weekly")
    warnings.push(
      cycle.length > 1
        ? `Rodízio semanal em ciclo de ${cycle.length} semanas; conferir as transições, domingos e instrumentos coletivos antes de aplicar.`
        : "Rodízio sem mudança possível: com cinco dias de funcionamento, as folgas ficam nos dias fechados.",
    );
  const activeRows = schedules.flatMap((schedule) => schedule.rows.filter((row) => !row.off));
  for (const rule of rules) {
    const v =
      rule.kind === "weekly_max"
        ? Math.max(...results.map((result) => result.total))
        : rule.kind === "daily_max"
          ? Math.max(...activeRows.map((row) => shift(row).worked))
          : rule.kind === "rest_min"
            ? Math.min(...cycleRests.map((result) => result.minRest))
            : Math.min(...activeRows.map((row) => row.breakMinutes));
    if (
      (rule.kind.endsWith("max") && v > rule.minutes) ||
      (rule.kind.endsWith("min") && v < rule.minutes)
    )
      risks.push(`${rule.title}: parâmetro cadastrado incompatível (${rule.reference}).`);
  }
  return {
    status: risks.length ? ("red" as const) : ("yellow" as const),
    risks: [...new Set(risks)],
    warnings: [...new Set(warnings)],
  };
}
