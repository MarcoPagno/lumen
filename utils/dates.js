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
