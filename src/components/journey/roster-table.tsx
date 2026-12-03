import { shortDays, type ScheduleRow } from "@/lib/journey/model";
import { duration, shift } from "@/lib/journey/calculator";

export function RosterTable({ names, rows }: { names: string[]; rows: ScheduleRow[] }) {
  return (
    <div
      className="overflow-x-auto"
      role="region"
      aria-label="Escala sugerida por funcionário"
      tabIndex={0}
    >
      <table className="schedule-table">
        <caption className="mb-3 text-left text-xs font-semibold">
          Escala sugerida por funcionário
        </caption>
        <thead>
          <tr>
            <th>Funcionário</th>
            {rows.map((r) => (
              <th key={r.day}>{shortDays[r.day]}</th>
            ))}
            <th>Semana</th>
          </tr>
        </thead>
        <tbody>
          {names.map((name, i) => (
            <tr key={i}>
              <td className="min-w-36 max-w-56 whitespace-normal break-words font-semibold">
                {name}
              </td>
              {rows.map((r) => (
                <td key={r.day} className="min-w-28">
                  {r.off ? (
                    <span className="text-muted-foreground">Folga</span>
                  ) : (
                    <>
                      <span className="block whitespace-nowrap">
                        {r.start}–{r.end}
                        {shift(r).end >= 1440 ? " (+1)" : ""}
                      </span>
                      <small className="block whitespace-nowrap text-muted-foreground">
                        {r.breakMinutes > 0
                          ? `${r.breakStart}–${shift(r).returnTime}`
                          : "Sem intervalo"}
                      </small>
                    </>
                  )}
                </td>
              ))}
              <td className="whitespace-nowrap font-semibold">
                {duration(rows.reduce((sum, r) => sum + shift(r).worked, 0))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
