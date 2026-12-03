import { describe, expect, it } from "vitest";
import { initialPlanner, plannerSchema } from "./model";
import { contractualHours, resizeEmployeeNames, rosterNames } from "./roster";
import { calculate, generateSchedule } from "./calculator";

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
