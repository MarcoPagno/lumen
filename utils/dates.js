export const WEEKDAY_INITIALS = ["D", "S", "T", "Q", "Q", "S", "S"];

export const WEEKDAY_NAMES = [
  "domingo",
  "segunda",
  "terça",
  "quarta",
  "quinta",
  "sexta",
  "sábado",
];

export function formatDate(dateOnlyString, options) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    ...options,
  }).format(new Date(`${dateOnlyString}T00:00:00.000Z`));
}

export function formatShortDate(dateOnlyString) {
  return formatDate(dateOnlyString, { day: "numeric", month: "short" }).replace(
    ".",
    "",
  );
}

export function pluralize(count, singular, plural) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function describeWeekdays(weekdays) {
  if (!weekdays || weekdays.length === 7) return "Todos os dias";
  if (weekdays.join() === "1,2,3,4,5,6") return "De segunda a sábado";
  if (weekdays.join() === "1,2,3,4,5") return "De segunda a sexta";
  if (weekdays.length === 1) {
    const [day] = weekdays;
    return `${[0, 6].includes(day) ? "Todo" : "Toda"} ${WEEKDAY_NAMES[day]}`;
  }
  return weekdays.map((day) => WEEKDAY_NAMES[day]).join(", ");
}
