import { type Planner, type ScheduleRow } from "./model";
export const toMinutes = (value: string) => {
  const [h = 0, m = 0] = value.split(":").map(Number);
  return h * 60 + m;
};
export const clock = (value: number) => {
  const m = ((Math.round(value) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
export const duration = (minutes: number) =>
  `${Math.floor(Math.abs(Math.round(minutes)) / 60)}h${String(Math.abs(Math.round(minutes)) % 60).padStart(2, "0")}`;
export function shift(row: ScheduleRow) {
  const start = toMinutes(row.start);
  let end = toMinutes(row.end);
  if (end < start) end += 1440;
  let breakStart = toMinutes(row.breakStart);
  if (breakStart < start) breakStart += 1440;
  const span = row.off ? 0 : end - start;
  const worked = row.off ? 0 : span - row.breakMinutes;
  const valid =
    row.off ||
    (span > 0 &&
      worked > 0 &&
      (row.breakMinutes === 0 || (breakStart >= start && breakStart + row.breakMinutes <= end)));
  const intervals =
    row.breakMinutes > 0
      ? [
          [start, breakStart],
          [breakStart + row.breakMinutes, end],
        ]
      : [[start, end]];
  let night = 0;
  if (!row.off)
    for (const [a = 0, b = 0] of intervals)
      for (let d = 0; d < 2; d++) {
        night += Math.max(0, Math.min(b, d * 1440 + 300) - Math.max(a, d * 1440));
        night += Math.max(0, Math.min(b, d * 1440 + 1440) - Math.max(a, d * 1440 + 1320));
      }
  return {
    start,
    end,
    span,
    worked,
    valid,
    breakStart,
    night,
    returnTime: clock(breakStart + row.breakMinutes),
  };
}
export function generateSchedule(p: Planner): ScheduleRow[] {
  const target = Math.round(p.hours * 60),
    base = Math.floor(target / 5),
    extra = target % 5;
  let index = 0;
  return Array.from({ length: 7 }, (_, day) => {
    const off = p.restDays.includes(day);
    const minutes = base + (index < extra ? 1 : 0);
    if (!off) index++;
    return {
      day,
      off,
      start: p.start,
      end: clock(toMinutes(p.start) + minutes + p.breakMinutes),
      breakStart: p.breakStart,
      breakMinutes: p.breakMinutes,
      holiday: false,
    };
  });
}
export function calculate(rows: ScheduleRow[], hours: number, monthlyFactor = 5) {
  const ordered = [...rows].sort((a, b) => a.day - b.day);
  const active = ordered.filter((r) => !r.off);
  const total = active.reduce((sum, r) => sum + shift(r).worked, 0);
  const rests = active.map((r, i) => {
    const next = active[(i + 1) % active.length];
    if (!next) return 10080;
    let day = next.day;
    if (i === active.length - 1) day += 7;
    return day * 1440 + toMinutes(next.start) - (r.day * 1440 + shift(r).end);
  });
  return {
    total,
    difference: Math.round(hours * 60) - total,
    monthly: Math.round(total * monthlyFactor),
    average: active.length ? Math.round(total / active.length) : 0,
    workingDays: active.length,
    offDays: ordered.filter((r) => r.off).map((r) => r.day),
    minRest: rests.length ? Math.min(...rests) : 0,
    maxRest: rests.length ? Math.max(...rests) : 0,
    night: active.reduce((sum, r) => sum + shift(r).night, 0),
    valid: ordered.every((r) => shift(r).valid),
  };
}

/** Actual rests across all week boundaries, including the cycle's restart. */
export function calculateCycleRest(weeks: ScheduleRow[][]) {
  const cycleDays = weeks.length * 7;
  const active = weeks
    .flatMap((rows, week) =>
      rows
        .filter((row) => !row.off)
        .map((row) => ({
          day: week * 7 + row.day,
          ...shift(row),
        })),
    )
    .sort((a, b) => a.day - b.day);
  const rests = active.map((row, index) => {
    const next = active[(index + 1) % active.length];
    if (!next) return 0;
    const nextDay = next.day + (index === active.length - 1 ? cycleDays : 0);
    return nextDay * 1440 + next.start - (row.day * 1440 + row.end);
  });
  const consecutive = active.map((row, index) => {
    let count = 1;
    for (let step = 1; step < active.length; step++) {
      const next = active[(index + step) % active.length];
      if (!next) break;
      const day = next.day + (index + step >= active.length ? cycleDays : 0);
      if (day !== row.day + step) break;
      count++;
    }
    return count;
  });
  return {
    minRest: rests.length ? Math.min(...rests) : 0,
    maxRest: rests.length ? Math.max(...rests) : 0,
    maxConsecutive: consecutive.length ? Math.max(...consecutive) : 0,
  };
}
