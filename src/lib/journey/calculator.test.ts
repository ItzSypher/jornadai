import { describe, it, expect } from "vitest";
import { initialPlanner } from "./model";
import { generateSchedule, calculate, shift } from "./calculator";
import { checkCompliance, pendingText } from "./compliance";
describe("Jornada 5x2", () => {
  for (const [hours, end] of [
    [40, "17:30"],
    [42, "17:54"],
    [44, "18:18"],
  ] as const)
    it(`${hours} horas em cinco dias`, () => {
      const rows = generateSchedule({ ...initialPlanner, hours, start: "08:30" });
      expect(rows[0]?.end).toBe(end);
      expect(calculate(rows, hours).total).toBe(hours * 60);
      expect(calculate(rows, hours).workingDays).toBe(5);
      expect(calculate(rows, hours).offDays).toEqual([5, 6]);
    });
  it("Exemplo 08:30 às 17:30 com 1h exclui intervalo", () => {
    const row = {
      day: 0,
      off: false,
      start: "08:30",
      end: "17:30",
      breakStart: "12:00",
      breakMinutes: 60,
      holiday: false,
    };
    expect(shift(row).span).toBe(540);
    expect(shift(row).worked).toBe(480);
  });
  it("Jornada cruza meia-noite e exclui intervalo noturno", () => {
    const row = {
      day: 0,
      off: false,
      start: "22:00",
      end: "07:00",
      breakStart: "02:00",
      breakMinutes: 60,
      holiday: false,
    };
    expect(shift(row).worked).toBe(480);
    expect(shift(row).night).toBe(360);
    expect(shift(row).valid).toBe(true);
  });
  it("Intervalos e horários distintos alteram total", () => {
    const rows = generateSchedule({ ...initialPlanner, hours: 40 });
    const first = rows[0];
    if (!first) throw Error("sem dia");
    rows[0] = { ...first, breakMinutes: 90 };
    expect(calculate(rows, 40).difference).toBe(30);
  });
  it("Identifica horas excedentes", () => {
    const rows = generateSchedule({ ...initialPlanner, hours: 44 });
    expect(calculate(rows, 40).difference).toBe(-240);
  });
  it("Duas folgas consecutivas domingo e segunda", () => {
    const rows = generateSchedule({ ...initialPlanner, restDays: [0, 6] });
    expect(calculate(rows, 44).offDays).toEqual([0, 6]);
    expect(calculate(rows, 44).total).toBe(2640);
  });
  it("Não aprova juridicamente sem instrumento validado", () => {
    const p = { ...initialPlanner, hours: 40 };
    p.rows = generateSchedule(p);
    expect(checkCompliance(p).status).toBe("yellow");
    expect(checkCompliance(p).warnings).toContain(pendingText);
  });
  it("Descanso inferior a 11h sinaliza risco", () => {
    const rows = generateSchedule({ ...initialPlanner, hours: 40 });
    const first = rows[0];
    if (!first) throw Error("sem dia");
    rows[0] = { ...first, end: "23:00" };
    expect(
      checkCompliance({ ...initialPlanner, rows }).risks.some((s) =>
        s.includes("inferior a 11 horas"),
      ),
    ).toBe(true);
  });
  it("Funcionamento segunda a sábado mantém cinco dias", () => {
    const p = { ...initialPlanner, businessDays: [0, 1, 2, 3, 4, 5] };
    p.rows = generateSchedule(p);
    expect(calculate(p.rows, 44).workingDays).toBe(5);
  });
  it("Trabalho domingo exige conferência", () => {
    const p = { ...initialPlanner, restDays: [4, 5], businessDays: [0, 1, 2, 3, 4, 5, 6] };
    p.rows = generateSchedule(p);
    expect(checkCompliance(p).warnings.some((s) => s.includes("domingo ou feriado"))).toBe(true);
  });
  it("Intervalo fora da jornada é inválido", () => {
    expect(
      shift({
        day: 0,
        off: false,
        start: "08:00",
        end: "17:00",
        breakStart: "18:00",
        breakMinutes: 60,
        holiday: false,
      }).valid,
    ).toBe(false);
  });
  it("Regra cadastrada incompatível impede estado sem risco", () => {
    const p = { ...initialPlanner };
    p.rows = generateSchedule(p);
    expect(
      checkCompliance(p, [
        {
          title: "Limite contratual",
          kind: "weekly_max",
          minutes: 2400,
          reference: "Contrato validado",
          source_url: "https://moura.app.br",
          updated_on: "2026-12-03",
        },
      ]).status,
    ).toBe("red");
  });
  it("Estimativa mensal usa fator declarado", () => {
    const rows = generateSchedule({ ...initialPlanner, hours: 40 });
    expect(calculate(rows, 40, 5).monthly).toBe(12000);
  });
});
