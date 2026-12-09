import { describe, expect, it } from "vitest";
import { generateSchedule } from "./calculator";
import { initialPlanner } from "./model";
import { generateRosterCycle } from "./roster";
import { reportAdjustments, reportMonth } from "./report-data";

describe("Escala do mês para impressão", () => {
  const cycle = generateRosterCycle({
    ...initialPlanner,
    hours: 42,
    employees: "3",
    employeeNames: ["Ana", "Bruno", "Caio"],
    businessDays: [0, 1, 2, 3, 4, 5],
  });

  it("inclui todos os 31 dias de um mês com seis semanas, sem dias de outros meses", () => {
    const month = reportMonth(cycle, "2026-03-15T12:00:00Z");
    expect(month.weeks).toHaveLength(6);
    expect(month.weeks.flatMap((week) => week.dates.filter((date) => date !== null)))
      .toEqual(Array.from({ length: 31 }, (_, index) => index + 1));
    expect(month.weeks[0]?.dates).toEqual([null, null, null, null, null, null, 1]);
  });

  it("repete o rodízio de três semanas até o fim do mês, preservando nomes e horários", () => {
    const month = reportMonth(cycle, "2026-12-04T03:13:00Z");
    expect(month.weeks.map((week) => week.cycleWeek)).toEqual([1, 2, 3, 1, 2]);
    expect(month.weeks[3]?.schedules).toEqual(cycle[0]);
    expect(month.weeks[4]?.schedules).toEqual(cycle[1]);
    expect(month.weeks[0]?.schedules.map((schedule) => schedule.name))
      .toEqual(["Ana", "Bruno", "Caio"]);
  });

  it("inclui 29 de fevereiro em ano bissexto", () => {
    const month = reportMonth(cycle, "2028-02-01T00:00:00Z");
    const dates = month.weeks.flatMap((week) => week.dates.filter((date) => date !== null));
    expect(dates).toHaveLength(29);
    expect(dates[28]).toBe(29);
  });
});

describe("Dados de jornada para impressão", () => {
  it("preserva o ajuste diário e não o substitui pelo horário padrão", () => {
    const rows = generateSchedule({ ...initialPlanner, hours: 40 });
    const adjusted = rows.map((row) =>
      row.day === 2
        ? { ...row, start: "09:00", breakStart: "13:00", breakMinutes: 30, end: "17:30" }
        : row,
    );
    const groups = reportAdjustments([{ name: "Ana", restDays: [5, 6], rows: adjusted }]);
    expect(groups).toHaveLength(2);
    expect(groups.find((group) => group.days.includes(2))).toMatchObject({
      name: "Ana",
      days: [2],
      row: { start: "09:00", breakStart: "13:00", breakMinutes: 30, end: "17:30" },
      minutes: 480,
    });
    expect(groups.find((group) => group.days.includes(0))?.days).toEqual([0, 1, 3, 4]);
  });

  it("inclui os cinco dias de cada funcionário em cada semana real do rodízio", () => {
    const p = {
      ...initialPlanner,
      hours: 40,
      employees: "3",
      employeeNames: ["Ana", "Bruno", "Caio"],
      businessDays: [0, 1, 2, 3, 4, 5],
    };
    const cycle = generateRosterCycle(p);
    expect(cycle).toHaveLength(3);
    for (const week of cycle) {
      const groups = reportAdjustments(week);
      for (const schedule of week) {
        const employee = groups.filter((group) => group.name === schedule.name);
        expect(employee.flatMap((group) => group.days)).toEqual(
          schedule.rows.filter((row) => !row.off).map((row) => row.day),
        );
        expect(employee.reduce((sum, group) => sum + group.minutes * group.days.length, 0)).toBe(
          2400,
        );
      }
    }
  });

  it("mantém horários noturnos e intervalos zero sem criar pausa", () => {
    const rows = generateSchedule({
      ...initialPlanner,
      hours: 40,
      start: "22:00",
      breakMinutes: 0,
      operatingMode: "overnight",
      dailyBusiness: initialPlanner.dailyBusiness.map((day) => ({
        ...day,
        open: "18:00",
        close: "06:00",
      })),
    });
    const groups = reportAdjustments([{ name: "Ana", restDays: [5, 6], rows }]);
    expect(groups[0]?.row).toMatchObject({ start: "22:00", end: "06:00", breakMinutes: 0 });
    expect(groups[0]?.minutes).toBe(480);
  });
});
