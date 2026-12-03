import { describe, expect, it } from "vitest";
import { initialPlanner, plannerSchema } from "./model";
import {
  contractualHours,
  distributeRestDays,
  generateRoster,
  resizeEmployeeNames,
  rosterCoverage,
  rosterNames,
} from "./roster";
import { calculate, generateSchedule } from "./calculator";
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
    expect(rosterCoverage(roster, p.businessDays).every((day) => day.working >= 1)).toBe(true);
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
    expect(rosterCoverage(roster, p.businessDays).every((day) => day.working >= 1)).toBe(true);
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
    expect(checkCompliance(p).warnings.some((text) => text.includes("Cobertura sem funcionário"))).toBe(
      true,
    );
  });
});
