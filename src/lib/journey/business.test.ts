import { describe, expect, it } from "vitest";
import { businessWindow } from "./business";
import { initialPlanner, plannerSchema } from "./model";
import { generateSchedule, calculate } from "./calculator";
import { checkCompliance } from "./compliance";

describe("Turnos de funcionamento", () => {
  it("funcionamento 24h equivale a 1440 minutos, sem alterar o contrato de 40h", () => {
    const p = { ...initialPlanner, hours: 40, operatingMode: "24h" as const, opening: "00:00", closing: "00:00" };
    p.rows = generateSchedule(p);
    expect(businessWindow(p, 0)).toEqual({ open: 0, close: 1440 });
    expect(calculate(p.rows, 40).total).toBe(2400);
    expect(checkCompliance(p).warnings.some((warning) => warning.includes("jornada fora do horário"))).toBe(false);
    expect(checkCompliance(p).warnings.some((warning) => warning.includes("não garante cobertura de todos os turnos"))).toBe(true);
  });
  it("turno noturno 18h às 6h atravessa a meia-noite", () => {
    const p = { ...initialPlanner, operatingMode: "overnight" as const, dailyBusiness: initialPlanner.dailyBusiness.map((day) => ({ ...day, open: "18:00", close: "06:00" })) };
    expect(businessWindow(p, 0)).toEqual({ open: 1080, close: 1800 });
  });
  it("expediente integral 6h às 22h permite manhã e tarde", () => {
    const p = { ...initialPlanner, operatingMode: "integral" as const, dailyBusiness: initialPlanner.dailyBusiness.map((day) => ({ ...day, open: "06:00", close: "22:00" })) };
    expect(businessWindow(p, 0)).toEqual({ open: 360, close: 1320 });
  });
  it("simulações antigas recebem horário definido como padrão", () => {
    const { operatingMode: _mode, ...legacy } = initialPlanner;
    expect(plannerSchema.parse({ ...legacy, rows: generateSchedule(initialPlanner) }).operatingMode).toBe("regular");
  });
});