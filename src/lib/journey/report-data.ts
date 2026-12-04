import { shift } from "./calculator";
import type { ScheduleRow } from "./model";
import type { EmployeeSchedule } from "./roster";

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
