import Link from "next/link";
import { formatDate } from "utils/dates.js";
import { COLOR_LABELS } from "utils/liturgy.js";

export default function LiturgicalHero({ day }) {
  return (
    <header
      data-liturgical={day.color}
      className="flex flex-col gap-4 rounded-3xl bg-liturgical-soft p-5 sm:p-6"
    >
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <p className="first-letter:uppercase">
          {formatDate(day.date, {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </p>
        <Link
          href="/calendario"
          className="shrink-0 font-medium text-liturgical underline underline-offset-4"
        >
          Calendário
        </Link>
      </div>

      <div className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl leading-tight font-semibold text-balance">
          {day.title}
        </h1>
        {day.season_title && (
          <p className="text-muted-foreground">{day.season_title}</p>
        )}
        {day.optional.length > 0 && (
          <p className="text-muted-foreground">{day.optional.join("; ")}</p>
        )}
      </div>

      <p className="flex flex-wrap items-center gap-2 text-sm">
        <span
          aria-hidden="true"
          className="size-3 rounded-full bg-liturgical"
        />
        {[day.rank_label, day.season_name, COLOR_LABELS[day.color]]
          .filter(Boolean)
          .join(", ")}
      </p>
    </header>
  );
}
