import { shortDays } from "@/lib/journey/model";
import { duration, shift } from "@/lib/journey/calculator";
import type { EmployeeSchedule } from "@/lib/journey/roster";

export function RosterTable({ schedules }: { schedules: EmployeeSchedule[] }) {
  const days = schedules[0]?.rows ?? [];
  return (
    <div
      className="overflow-x-auto"
      role="region"
      aria-label="Escala individual com folgas distribuídas"
      tabIndex={0}
    >
      <table className="schedule-table">
        <caption className="mb-3 text-left text-xs font-semibold">
          Escala sugerida por funcionário
        </caption>
        <thead>
          <tr>
            <th>Funcionário</th>
            {days.map((row) => (
              <th key={row.day}>{shortDays[row.day]}</th>
            ))}
            <th>Semana</th>
          </tr>
        </thead>
        <tbody>
          {schedules.map((schedule) => (
            <tr key={schedule.name}>
              <td className="min-w-36 max-w-56 whitespace-normal break-words font-semibold">
                {schedule.name}
                <small className="mt-1 block font-normal text-muted-foreground">
                  Folgas: {schedule.restDays.map((day) => shortDays[day]).join(" e ")}
                </small>
              </td>
              {schedule.rows.map((row) => (
                <td key={row.day} className="min-w-28">
                  {row.off ? (
                    <span className="font-semibold text-muted-foreground">Folga</span>
                  ) : (
                    <>
                      <span className="block whitespace-nowrap">
                        {row.start}–{row.end}
                        {shift(row).end >= 1440 ? " (+1)" : ""}
                      </span>
                      <small className="block whitespace-nowrap text-muted-foreground">
                        {row.breakMinutes > 0
                          ? `${row.breakStart}–${shift(row).returnTime}`
                          : "Sem intervalo"}
                      </small>
                    </>
                  )}
                </td>
              ))}
              <td className="whitespace-nowrap font-semibold">
                {duration(schedule.rows.reduce((sum, row) => sum + shift(row).worked, 0))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
