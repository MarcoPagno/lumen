import { IndulgenceList } from "components/today/IndulgenceCard.jsx";
import { formatDate } from "utils/dates.js";
import { getTags } from "utils/liturgy.js";

export default function DayRow({ day, isToday = false }) {
  const tags = getTags(day);

  return (
    <li
      data-liturgical={day.color}
      aria-current={isToday ? "date" : undefined}
      className="flex gap-3 py-3"
    >
      <span className="flex w-12 shrink-0 flex-col text-sm">
        <span className="text-muted-foreground">
          {formatDate(day.date, { weekday: "short" }).replace(".", "")}
        </span>
        <span className="text-lg leading-tight font-semibold tabular-nums">
          {Number(day.date.slice(8))}
        </span>
      </span>
      <span
        aria-hidden="true"
        className="mt-1.5 size-2.5 shrink-0 rounded-full bg-liturgical"
      />
      <div className="flex min-w-0 flex-col gap-1">
        <span className={isToday ? "font-semibold" : undefined}>
          {day.title}
          {isToday && " (hoje)"}
        </span>
        {day.optional.length > 0 && (
          <span className="text-sm text-muted-foreground">
            {day.optional.join("; ")}
          </span>
        )}
        {tags.length > 0 && (
          <span className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-liturgical-soft px-2.5 py-0.5 text-xs font-medium text-liturgical"
              >
                {tag}
              </span>
            ))}
          </span>
        )}
        {day.indulgences.length > 0 && (
          <details>
            <summary className="min-h-10 cursor-pointer py-2 text-sm font-medium">
              Como lucrar a indulgência
            </summary>
            <div className="flex flex-col gap-3 text-sm">
              <IndulgenceList items={day.indulgences} />
            </div>
          </details>
        )}
      </div>
    </li>
  );
}
