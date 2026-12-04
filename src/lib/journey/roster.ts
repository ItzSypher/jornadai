import { generateSchedule } from "./calculator";
import type { Planner, ScheduleRow } from "./model";

export const contractualHours = [44, 40, 42] as const;

export function resizeEmployeeNames(names: string[], count: number) {
  return Array.from(
    { length: Math.max(1, Math.min(200, Math.trunc(count) || 1)) },
    (_, i) => names[i] ?? "",
  );
}

export function rosterNames(
  p: Pick<Planner, "employee" | "employees"> & { employeeNames?: string[] },
) {
  if (!p.employeeNames?.length) return [p.employee || "Funcionário 1"];
  return resizeEmployeeNames(p.employeeNames, Number(p.employees)).map(
    (name, i) => name.trim() || `Funcionário ${i + 1}`,
  );
}

export type EmployeeSchedule = {
  name: string;
  restDays: number[];
  rows: ScheduleRow[];
};

const allRestPairs = Array.from({ length: 7 }, (_, first) =>
  Array.from({ length: 6 - first }, (_, index) => [first, first + index + 1]),
).flat();
const pairKey = (pair: number[]) => [...pair].sort((a, b) => a - b).join("-");
const isConsecutive = (pair: number[]) => {
  const [first = 0, second = 0] = [...pair].sort((a, b) => a - b);
  return second - first === 1 || (first === 0 && second === 6);
};

/**
 * Builds a fixed weekly 5x2 pattern per employee. Closed days are used first;
 * the remaining rests are spread so no operating day loses the whole team
 * while an unused alternative exists.
 */
export function distributeRestDays(p: Planner) {
  const employeeCount = rosterNames(p).length;
  const businessDays = [...new Set(p.businessDays)].sort((a, b) => a - b);
  const closedDays = Array.from({ length: 7 }, (_, day) => day).filter(
    (day) => !businessDays.includes(day),
  );
  // With five operating days both closed days are required; with six, one is.
  const requiredClosedDays = businessDays.length >= 5 ? closedDays : [];
  const eligiblePairs = allRestPairs.filter((pair) =>
    requiredClosedDays.every((day) => pair.includes(day)),
  );
  const candidates = eligiblePairs.length ? eligiblePairs : allRestPairs;
  const preferred = [...p.restDays].sort((a, b) => a - b);
  const preferredKey = pairKey(preferred);
  const offCounts = Array.from({ length: 7 }, () => 0);
  const used = new Set<string>();
  const distribution: number[][] = [];

  for (let employee = 0; employee < employeeCount; employee++) {
    let best: { pair: number[]; score: number[] } | undefined;
    for (const pair of candidates) {
      const nextCounts = offCounts.map((count, day) => count + (pair.includes(day) ? 1 : 0));
      const uncoveredDays = businessDays.filter(
        (day) => (nextCounts[day] ?? 0) >= employeeCount,
      ).length;
      const score = [
        uncoveredDays,
        used.has(pairKey(pair)) ? 1 : 0,
        employee === 0 && pairKey(pair) !== preferredKey ? 1 : 0,
        -pair.filter((day) => closedDays.includes(day)).length,
        nextCounts.reduce((sum, count) => sum + count * count, 0),
        p.restMode === "alternating" ? (isConsecutive(pair) ? 1 : 0) : isConsecutive(pair) ? 0 : 1,
        -pair.filter((day) => preferred.includes(day)).length,
        pair[0] ?? 0,
        pair[1] ?? 0,
      ];
      if (!best) best = { pair, score };
      else {
        for (let index = 0; index < score.length; index++) {
          if (score[index] === best.score[index]) continue;
          if ((score[index] ?? 0) < (best.score[index] ?? 0)) best = { pair, score };
          break;
        }
      }
    }
    const selected = best?.pair ?? preferred;
    distribution.push([...selected]);
    used.add(pairKey(selected));
    for (const day of selected) offCounts[day] = (offCounts[day] ?? 0) + 1;
  }
  return distribution;
}

export function generateRoster(p: Planner): EmployeeSchedule[] {
  const names = rosterNames(p);
  const template = p.rows.length === 7 ? p.rows : generateSchedule(p);
  const restDistribution = distributeRestDays(p);
  return names.map((name, index) => {
    const restDays = restDistribution[index] ?? restDistribution[0] ?? [5, 6];
    return {
      name,
      restDays,
      rows: template
        .map((row) => ({ ...row, off: restDays.includes(row.day) }))
        .sort((a, b) => a.day - b.day),
    };
  });
}

/** Rotates complete assignments, preserving each week's team coverage. */
export function generateRosterCycle(p: Planner): EmployeeSchedule[][] {
  const base = generateRoster(p);
  if (p.restMode !== "weekly" || p.businessDays.length <= 5) return [base];
  if (base.length === 1) {
    const employee = base[0];
    if (!employee) return [base];
    const closed = Array.from({ length: 7 }, (_, day) => day).filter(
      (day) => !p.businessDays.includes(day),
    );
    const pairs = allRestPairs.filter((pair) => closed.every((day) => pair.includes(day)));
    return pairs.map((restDays) => [
      {
        name: employee.name,
        restDays: [...restDays],
        rows: employee.rows.map((row) => ({ ...row, off: restDays.includes(row.day) })),
      },
    ]);
  }
  const weeks = Array.from({ length: base.length }, (_, week) =>
    base.map((employee, index) => {
      const assignment = base[(index + week) % base.length] ?? employee;
      return {
        name: employee.name,
        restDays: [...assignment.restDays],
        rows: assignment.rows.map((row) => ({ ...row })),
      };
    }),
  );
  // Stop at the first complete repetition of the assignments.
  const signature = (week: EmployeeSchedule[]) => week.map((s) => pairKey(s.restDays)).join("|");
  const repeat = weeks.findIndex((week, index) => index > 0 && signature(week) === signature(base));
  return repeat > 0 ? weeks.slice(0, repeat) : weeks;
}

export function rosterCoverage(schedules: EmployeeSchedule[], businessDays: number[]) {
  return [...new Set(businessDays)]
    .sort((a, b) => a - b)
    .map((day) => ({
      day,
      working: schedules.filter((schedule) => !schedule.rows[day]?.off).length,
      resting: schedules.filter((schedule) => schedule.rows[day]?.off).length,
    }));
}
