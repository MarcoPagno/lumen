import liturgicalCalendar from "models/liturgical-calendar.js";
import { getMysteries } from "utils/prayers.js";
import localDate from "infra/date.js";

export const COLOR_LABELS = {
  green: "cor verde",
  violet: "cor roxa",
  white: "cor branca ou dourada",
  red: "cor vermelha",
  rose: "cor rosa ou roxa",
};

const OBLIGATION_TAGS = {
  fast: "Jejum",
  abstinence: "Abstinência",
  friday_penance: "Penitência",
};

export function getTags(day) {
  return [
    day.is_precept && "Preceito",
    ...day.obligations.map(({ key }) => OBLIGATION_TAGS[key]),
    day.indulgences.length > 0 && "Indulgência",
  ].filter(Boolean);
}

// The weekdays of the Easter octave rank as solemnities, but listing all six
// would hide the days that ask something of him.
export function isNoteworthy(day) {
  if (day.title.endsWith("na Oitava da Páscoa")) return false;
  return (
    getTags(day).length > 0 ||
    ["solemnity", "feast", "commemoration", "sunday"].includes(day.rank)
  );
}

// Adapts the ready-made items to the day: Regina Caeli replaces the Angelus in
// Eastertide, and the Rosary shows which mysteries to pray.
export function adaptItem(item, date) {
  if (item.template_slug === "angelus" && item.title === "Angelus") {
    const { marian_antiphon } = liturgicalCalendar.getDay(date);
    return {
      ...item,
      title: marian_antiphon === "angelus" ? "Angelus" : "Regina Caeli",
      link: `/oracoes#${marian_antiphon}`,
    };
  }
  if (item.template_slug === "terco") {
    const { name } = getMysteries(localDate.getWeekday(date));
    return { ...item, cue: [name, item.cue].filter(Boolean).join(". ") };
  }
  return item;
}
