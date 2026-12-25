import localDate from "infra/date.js";
import seasonModel from "models/season.js";
import { formatDate, pluralize } from "utils/dates.js";

export function formatLongDate(date) {
  return formatDate(date, { day: "numeric", month: "long" });
}

export function describeCountdown(season, date) {
  if (date < season.start) {
    const days = localDate.diffInDays(date, season.start);
    return days === 1 ? "Começa amanhã" : `Começa em ${days} dias`;
  }
  const days = localDate.diffInDays(date, season.target_date);
  return `${days === 1 ? "Falta" : "Faltam"} ${pluralize(days, "dia", "dias")} para ${season.target}`;
}

// The season to put in evidence: going on, or about to begin.
export function getHighlightedSeason(date) {
  const [season] = seasonModel.getUpcoming(date);
  return seasonModel.getPhase(season, date) === "later" ? null : season;
}

export function getSeasonItems(items, season) {
  return (items ?? []).filter((item) => item.season === season.key);
}
