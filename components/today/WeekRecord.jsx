import Card from "components/Card.jsx";
import { formatDate } from "utils/dates.js";

export default function WeekRecord({ week }) {
  const daysWithPlan = week.filter((day) => day.total > 0);
  if (daysWithPlan.length < 2) return null;

  return (
    <Card>
      <h2 className="text-lg font-semibold">Seus últimos dias</h2>
      <ol className="flex justify-between gap-1">
        {week.map((day) => (
          <li key={day.date} className="flex flex-col items-center gap-1">
            <span className="flex h-16 w-6 items-end overflow-hidden rounded-full border border-muted-foreground/40 bg-muted">
              <span
                className="w-full rounded-full bg-primary"
                style={{
                  height: day.total ? `${(day.done / day.total) * 100}%` : 0,
                }}
              />
            </span>
            <span className="text-sm text-muted-foreground">
              {formatDate(day.date, { weekday: "short" }).replace(".", "")}
            </span>
            <span className="sr-only">
              {day.done} de {day.total}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted-foreground">
        Um dia perdido não desfaz o hábito. O que conta é recomeçar.
      </p>
    </Card>
  );
}
