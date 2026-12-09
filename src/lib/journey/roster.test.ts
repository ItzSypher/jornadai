import { describe, expect, it } from "vitest";
import { initialPlanner, plannerSchema } from "./model";
import {
  contractualHours,
  distributeRestDays,
  generateRoster,
  generateRosterCycle,
  resizeEmployeeNames,
  rosterCoverage,
  rosterNames,
} from "./roster";
import { calculate, calculateCycleRest, generateSchedule, shift } from "./calculator";
import { checkCompliance } from "./compliance";

describe("Equipe e contratos", () => {
  it("oferece contratos de 44, 40 e 42 horas", () => {
    expect(contractualHours).toEqual([44, 40, 42]);
    for (const hours of contractualHours)
      expect(calculate(generateSchedule({ ...initialPlanner, hours }), hours).total).toBe(
        hours * 60,
      );
  });
  it("abre um nome para cada funcionário preservando os existentes", () => {
    expect(resizeEmployeeNames(["Ana", "Bruno"], 3)).toEqual(["Ana", "Bruno", ""]);
    expect(resizeEmployeeNames(["Ana", "Bruno"], 1)).toEqual(["Ana"]);
  });
  it("inclui os nomes da equipe na escala", () => {
    expect(
      rosterNames({ ...initialPlanner, employees: "2", employeeNames: ["Ana", "Bruno"] }),
    ).toEqual(["Ana", "Bruno"]);
  });
  it("mantém o funcionário das simulações anteriores", () => {
    const { employeeNames, cep, street, neighborhood, addressNumber, ...old } = initialPlanner;
    const parsed = plannerSchema.parse({
      ...old,
      employee: "Ana",
      rows: generateSchedule(initialPlanner),
    });
    expect(rosterNames(parsed)).toEqual(["Ana"]);
    expect(parsed.cep).toBe("");
  });
});

describe("Distribuição individual das folgas", () => {
  it("distribui a segunda folga em funcionamento de segunda a sábado", () => {
    const p: typeof initialPlanner = {
      ...initialPlanner,
      employees: "3",
      employeeNames: ["Ana", "Bruno", "Caio"],
      businessDays: [0, 1, 2, 3, 4, 5],
      restDays: [5, 6],
      restMode: "distributed",
    };
    p.rows = generateSchedule(p);
    const roster = generateRoster(p);
    expect(new Set(roster.map((schedule) => schedule.restDays.join("-"))).size).toBe(3);
    for (const schedule of roster) {
      expect(schedule.restDays).toContain(6);
      expect(calculate(schedule.rows, p.hours).workingDays).toBe(5);
      expect(calculate(schedule.rows, p.hours).total).toBe(2640);
    }
    expect(rosterCoverage(roster, p).every((day) => day.working >= 1)).toBe(true);
  });
  it("não deixa os dois funcionários de folga no mesmo dia útil", () => {
    const p: typeof initialPlanner = {
      ...initialPlanner,
      employees: "2",
      employeeNames: ["Ana", "Bruno"],
      businessDays: [0, 1, 2, 3, 4, 5, 6],
      restDays: [5, 6],
      restMode: "distributed",
    };
    p.rows = generateSchedule(p);
    const roster = generateRoster(p);
    expect(roster[0]?.restDays).not.toEqual(roster[1]?.restDays);
    expect(rosterCoverage(roster, p).every((day) => day.working >= 1)).toBe(true);
  });
  it("mantém as duas folgas fora do expediente quando só há cinco dias de funcionamento", () => {
    const p = {
      ...initialPlanner,
      employees: "3",
      employeeNames: ["Ana", "Bruno", "Caio"],
      businessDays: [0, 1, 2, 3, 4],
      restDays: [5, 6],
      restMode: "distributed",
    };
    expect(distributeRestDays(p)).toEqual([
      [5, 6],
      [5, 6],
      [5, 6],
    ]);
  });
  it("avisa quando um funcionário sozinho não cobre seis dias de funcionamento", () => {
    const p = {
      ...initialPlanner,
      businessDays: [0, 1, 2, 3, 4, 5],
      rows: generateSchedule(initialPlanner),
    };
    expect(
      checkCompliance(p).risks.some((text) => text.includes("Cobertura sem funcionário")),
    ).toBe(true);
  });
});

describe("Rodízio semanal", () => {
  const planner = {
    ...initialPlanner,
    employees: "3",
    employeeNames: ["Ana", "Bruno", "Caio"],
    businessDays: [0, 1, 2, 3, 4, 5],
    restMode: "weekly",
    hours: 40,
    rows: generateSchedule({ ...initialPlanner, hours: 40 }),
  };
  it("muda as folgas de cada funcionário a cada semana e completa o ciclo", () => {
    const cycle = generateRosterCycle(planner);
    expect(cycle).toHaveLength(3);
    for (let index = 0; index < 3; index++) {
      const patterns = cycle.map((week) => week[index]?.restDays.join("-"));
      expect(new Set(patterns).size).toBe(3);
      expect(cycle[1]?.[index]?.restDays).toEqual(cycle[0]?.[(index + 1) % 3]?.restDays);
    }
  });
  it("mantém duas folgas, 40 horas e cobertura dos seis dias em todas as semanas", () => {
    for (const week of generateRosterCycle(planner)) {
      for (const schedule of week) {
        expect(schedule.restDays).toHaveLength(2);
        expect(schedule.restDays).toContain(6);
        expect(calculate(schedule.rows, 40).total).toBe(2400);
        expect(calculate(schedule.rows, 40).workingDays).toBe(5);
      }
      expect(rosterCoverage(week, planner).every((day) => day.working >= 1)).toBe(
        true,
      );
    }
  });
  it("preserva a cobertura de sete dias com dois funcionários durante o rodízio", () => {
    const cycle = generateRosterCycle({
      ...planner,
      employees: "2",
      businessDays: [0, 1, 2, 3, 4, 5, 6],
    });
    expect(cycle).toHaveLength(2);
    for (const week of cycle)
      expect(rosterCoverage(week, { ...planner, businessDays: [0, 1, 2, 3, 4, 5, 6] }).every((day) => day.working >= 1)).toBe(
        true,
      );
  });
  it("mantém folgas nos dias fechados quando só há cinco dias de funcionamento", () => {
    const cycle = generateRosterCycle({ ...planner, businessDays: [0, 1, 2, 3, 4] });
    expect(cycle).toHaveLength(1);
    expect(cycle[0]?.map((s) => s.restDays)).toEqual([
      [5, 6],
      [5, 6],
      [5, 6],
    ]);
  });
  it("confere o descanso real na passagem das semanas e no reinício do ciclo", () => {
    const template = generateSchedule({ ...initialPlanner, hours: 40 });
    const weeks = [
      [0, 1],
      [5, 6],
    ].map((restDays) => template.map((row) => ({ ...row, off: restDays.includes(row.day) })));
    expect(calculateCycleRest(weeks)).toEqual({ minRest: 900, maxRest: 6660, maxConsecutive: 10 });
  });
  it("não aprova silenciosamente transições com mais de seis dias de trabalho", () => {
    const p = { ...planner, employees: "2", businessDays: [0, 1, 2, 3, 4, 5, 6] };
    expect(
      checkCompliance(p).risks.some((risk) => risk.includes("mais de seis dias consecutivos")),
    ).toBe(true);
  });
});

describe("Cobertura de todo o expediente", () => {
  it("escalona duas pessoas para abertura e fechamento sem lacunas nem pausas descobertas", () => {
    const p = {
      ...initialPlanner,
      hours: 40,
      employees: "2",
      employeeNames: ["Ana", "Bruno"],
      businessDays: [0, 1, 2, 3, 4],
      restDays: [5, 6],
    };
    const roster = generateRoster(p);
    expect(roster[0]?.rows[0]).toMatchObject({ start: "08:00", end: "17:00" });
    expect(roster[1]?.rows[0]).toMatchObject({ start: "09:00", end: "18:00" });
    for (const day of rosterCoverage(roster, p)) {
      expect(day.covered).toBe(true);
      expect(day.gaps).toEqual([]);
    }
    expect(roster.every((schedule) => calculate(schedule.rows, 40).total === 2400)).toBe(true);
  });
  it("aponta as faixas sem funcionário quando uma pessoa não cobre dez horas e o intervalo", () => {
    const p = { ...initialPlanner, hours: 40, businessDays: [0, 1, 2, 3, 4] };
    const coverage = rosterCoverage(generateRoster(p), p);
    expect(coverage[0]?.covered).toBe(false);
    expect(coverage[0]?.gaps).toEqual([
      { start: 720, end: 780 },
      { start: 1020, end: 1080 },
    ]);
    expect(checkCompliance(p).risks.some((risk) => risk.includes("12:00–13:00"))).toBe(true);
  });
  it("mantém sábado reduzido e 40 horas por pessoa durante o rodízio", () => {
    const p = {
      ...initialPlanner,
      hours: 40,
      breakMinutes: 0,
      employees: "3",
      employeeNames: ["Ana", "Bruno", "Caio"],
      businessDays: [0, 1, 2, 3, 4, 5],
      dailyBusiness: initialPlanner.dailyBusiness.map((day) =>
        day.day === 5 ? { ...day, open: "08:00", close: "12:00" } : day,
      ),
    };
    for (const week of generateRosterCycle(p)) {
      for (const schedule of week) {
        expect(calculate(schedule.rows, 40).total).toBe(2400);
        const saturday = schedule.rows[5];
        if (saturday && !saturday.off) expect(shift(saturday).worked).toBe(240);
      }
      expect(rosterCoverage(week, p).every((day) => day.covered)).toBe(true);
    }
  });
});
