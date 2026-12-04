import { shift } from "./calculator";
import type { ScheduleRow } from "./model";
import type { EmployeeSchedule } from "./roster";

/** Calendar weeks start on Monday; week containing day 1 starts the saved cycle. */
export function reportMonth(cycle: EmployeeSchedule[][], emittedAt: string) {
  // Use the emission's date portion, so PDF regeneration is timezone-independent.
  const match = /^(\d{4})-(\d{2})-\d{2}/.exec(emittedAt);
  if (!match) throw new Error("Data de emissão inválida para a escala mensal.");
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  if (month < 0 || month > 11) throw new Error("Mês de emissão inválido.");
  const first = new Date(Date.UTC(year, month, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const weeks = Array.from({ length: Math.ceil((offset + count) / 7) }, (_, index) => {
    const dates = Array.from({ length: 7 }, (_, day) => {
      const date = index * 7 + day - offset + 1;
      return date >= 1 && date <= count ? date : null;
    });
    return {
      number: index + 1,
      cycleWeek: cycle.length ? index % cycle.length + 1 : 1,
      dates,
      schedules: cycle[index % cycle.length] ?? [],
    };
  });
  return {
    label: first.toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }),
    weeks,
  };
}

/** Group only identical working clocks; retain every adjusted day and employee. */
export function reportAdjustments(schedules: EmployeeSchedule[]) {
  return schedules.flatMap((schedule) => {
    const groups = new Map<
      string,
      { name: string; days: number[]; row: ScheduleRow; minutes: number }
    >();
    for (const row of [...schedule.rows].sort((a, b) => a.day - b.day)) {
      if (row.off) continue;
      const key = [row.start, row.breakStart, row.breakMinutes, row.end].join("|");
      const existing = groups.get(key);
      if (existing) existing.days.push(row.day);
      else
        groups.set(key, {
          name: schedule.name,
          days: [row.day],
          row: { ...row },
          minutes: shift(row).worked,
        });
    }
    return [...groups.values()];
  });
}
