import Link from "next/link";
import Card from "components/Card.jsx";
import DayRow from "components/today/DayRow.jsx";
import indulgences from "models/indulgences.js";
import liturgicalCalendar from "models/liturgical-calendar.js";
import localDate from "infra/date.js";
import { formatShortDate } from "utils/dates.js";
import { isNoteworthy } from "utils/liturgy.js";

export default function ChurchWeek({ date }) {
  const days = liturgicalCalendar
    .getDays(localDate.addDays(date, 1), 7)
    .filter(isNoteworthy);

  const temporary = indulgences.getTemporary(date);

  return (
    <Card>
      <h2 className="text-lg font-semibold">Próximos dias na Igreja</h2>
      <ul className="flex flex-col divide-y divide-border">
        {days.map((day) => (
          <DayRow key={day.date} day={day} />
        ))}
      </ul>
      {temporary.map((item) => (
        <p key={item.key} className="text-sm">
          Indulgência do {item.title}: até {formatShortDate(item.to)}.
        </p>
      ))}
      <Link
        href="/calendario#indulgencias"
        className="flex min-h-10 items-center text-sm font-medium underline underline-offset-4"
      >
        Indulgência plenária em qualquer dia
      </Link>
    </Card>
  );
}
