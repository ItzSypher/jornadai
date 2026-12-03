import type { Planner } from "./model";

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
