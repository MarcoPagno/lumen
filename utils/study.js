import { formatDate } from "utils/dates.js";

// Opens the new topic form already filled in with what was just read.
export function getStudyUrl({ title, source }) {
  return `/temas/novo?${new URLSearchParams({ titulo: title, fonte: source })}`;
}

export function getBookUrl({ shelf, slug }) {
  return shelf === "philosophy"
    ? `/estudos/obras/${slug}`
    : `/leituras/espirituais/${slug}`;
}

export function formatStudyDate(date) {
  return formatDate(date, { day: "numeric", month: "long", year: "numeric" });
}
