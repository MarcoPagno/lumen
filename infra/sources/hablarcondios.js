import { parse } from "node-html-parser";
import localDate from "infra/date.js";
import http from "infra/sources/http.js";
import readingText from "models/reading-text.js";

const ORIGIN = "https://hablarcondios.org/pt";
const MEDITATION_URL = `${ORIGIN}/meditacao-diaria/`;

// The site only publishes the meditations around its own "today", which in
// Spain begins hours before it does in Brazil.
const SOURCE_TIMEZONE = "Europe/Madrid";
const PAGES_BY_OFFSET = {
  "-1": `${ORIGIN}/meditacao-no-dia-anterior/`,
  0: MEDITATION_URL,
  1: `${ORIGIN}/meditacao-no-dia-seguinte/`,
};

const MONTHS =
  "JANEIRO FEVEREIRO MARÇO ABRIL MAIO JUNHO JULHO AGOSTO SETEMBRO OUTUBRO NOVEMBRO DEZEMBRO".split(
    " ",
  );
const WEEKDAYS = [
  "DOMINGO",
  "SEGUNDA-FEIRA",
  "TERÇA-FEIRA",
  "QUARTA-FEIRA",
  "QUINTA-FEIRA",
  "SEXTA-FEIRA",
  "SÁBADO",
];

const client = http.createClient();

function takeText(article, selector) {
  const node = article.querySelector(selector);
  const text = node?.text.replace(/\s+/g, " ").trim() || null;
  node?.remove();
  return text;
}

function extractMeditation(pageHtml) {
  const article = parse(pageHtml).querySelector("article");
  if (!article) return null;

  const heading = takeText(article, "h1");
  const day = takeText(article, ".DiaLiturgico");
  const title = takeText(article, ".Titulo")?.replace(/^\d+\.\s*/, "");
  article.querySelectorAll("figure").forEach((node) => node.remove());

  const html = readingText.sanitizeHtml(article.innerHTML);
  if (!html) return null;

  return { day, title: title ?? heading, html };
}

// The page doesn't carry a date, but its heading names the day of the month or
// of the week. `null` when it names neither.
function isForDate(day, date) {
  const heading = (day ?? "").toUpperCase();

  const dayOfMonth = new RegExp(`(\\d{1,2})\\s*DE\\s*(${MONTHS.join("|")})`);
  const match = dayOfMonth.exec(heading);
  if (match) {
    return (
      Number(match[1]) === Number(date.slice(8)) &&
      MONTHS.indexOf(match[2]) + 1 === Number(date.slice(5, 7))
    );
  }

  const weekday = WEEKDAYS.findIndex((name) => heading.includes(name));
  return weekday === -1 ? null : weekday === localDate.getWeekday(date);
}

async function fetchPage(url) {
  const pageHtml = await client.getHtml(url, {
    timeoutInMilliseconds: 10000,
    interactive: true,
  });
  return extractMeditation(pageHtml);
}

async function fetchForDate(date) {
  const sourceToday = localDate.toLocalDateOnlyString(
    new Date(),
    SOURCE_TIMEZONE,
  );
  const offset = localDate.diffInDays(sourceToday, date);
  const expectedUrl = PAGES_BY_OFFSET[offset];
  if (!expectedUrl) return null;

  const expected = await fetchPage(expectedUrl);
  const isExpected = expected ? isForDate(expected.day, date) : false;
  if (isExpected !== false) return { ...expected, is_confirmed: isExpected };

  const otherUrls = Object.values(PAGES_BY_OFFSET).filter(
    (url) => url !== expectedUrl,
  );
  for (const url of otherUrls) {
    const other = await fetchPage(url).catch(() => null);
    if (other && isForDate(other.day, date)) {
      return { ...other, is_confirmed: true };
    }
  }

  return expected && { ...expected, is_confirmed: false };
}

const hablarcondios = {
  MEDITATION_URL,
  extractMeditation,
  isForDate,
  fetchForDate,
};

export default hablarcondios;
