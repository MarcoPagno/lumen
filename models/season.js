import localDate from "infra/date.js";
import liturgicalCalendar from "models/liturgical-calendar.js";
import plans from "models/season-plans.json";

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

const SEASONS = {
  lent: {
    name: "Quaresma",
    target: "a Páscoa",
    noticeDays: 10,
    // Until Holy Saturday, as the penances are usually kept, although the
    // liturgical season ends with the Mass of the Lord's Supper.
    getDates: (year) => ({
      start: year.ashWednesday,
      target_date: year.easter,
    }),
  },
  advent: {
    name: "Advento",
    target: "o Natal",
    noticeDays: 7,
    getDates: (year) => ({
      start: year.advent,
      target_date: `${year.advent.slice(0, 4)}-12-25`,
    }),
  },
};

function getSeason(slug, year) {
  const { name, target, getDates } = SEASONS[slug];
  const { start, target_date } = getDates(liturgicalCalendar.getYear(year));
  return {
    key: `${slug}-${year}`,
    slug,
    name,
    target,
    start,
    end: localDate.addDays(target_date, -1),
    target_date,
  };
}

// The season going on, or the next one, followed by the other.
function getUpcoming(date) {
  const year = Number(date.slice(0, 4));
  return Object.keys(SEASONS)
    .map((slug) => {
      const season = getSeason(slug, year);
      return season.end >= date ? season : getSeason(slug, year + 1);
    })
    .sort((a, b) => a.start.localeCompare(b.start));
}

function findUpcoming(key, date) {
  return getUpcoming(date).find((season) => season.key === key);
}

// "soon" is when the app starts inviting to choose an offering.
function getPhase(season, date) {
  if (date >= season.start) return "active";
  const daysLeft = localDate.diffInDays(date, season.start);
  return daysLeft <= SEASONS[season.slug].noticeDays ? "soon" : "later";
}

function getName(key) {
  return SEASONS[key?.split("-")[0]]?.name ?? null;
}

function getItemSlug(season, slug) {
  return `${season.key}:${slug}`;
}

function getReadingSlug(season, reading) {
  return getItemSlug(season, `leitura-${reading.slug}`);
}

function findReading(itemSlug) {
  const [key, slug] = (itemSlug ?? "").split(":");
  return plans[key.split("-")[0]]?.readings.find(
    (reading) => `leitura-${reading.slug}` === slug,
  );
}

// The entries are counted back from the last day, so that the Passion falls on
// Good Friday and Christmas Eve gets the last chapter, however long the season.
function getReadingEntry(season, reading, date) {
  const weekdays = reading.weekdays ?? EVERY_DAY;
  if (date < season.start || date > season.end) return null;
  if (!weekdays.includes(localDate.getWeekday(date))) return null;

  const daysLeft = localDate.diffInDays(date, season.end);
  const scheduledAfter = Array.from({ length: daysLeft }, (_, index) =>
    localDate.getWeekday(localDate.addDays(date, index + 1)),
  ).filter((weekday) => weekdays.includes(weekday)).length;

  return reading.entries[reading.entries.length - 1 - scheduledAfter] ?? null;
}

// What the routine needs to store for each choice of the catalogue.
function getChoice(season, itemSlug) {
  const reading = findReading(itemSlug);
  if (reading) {
    return {
      slug: getReadingSlug(season, reading),
      title: `Leitura: ${reading.title}`,
      weekdays: reading.weekdays,
      period: "anytime",
      link: "/tempos#leitura",
      start_date: season.start,
      end_date: season.end,
      is_reading: true,
    };
  }

  const offering = plans[season.slug].offerings.find(
    (item) => getItemSlug(season, item.slug) === itemSlug,
  );
  if (!offering) return null;

  const year = season.key.split("-")[1];
  return {
    slug: itemSlug,
    title: offering.title,
    cue: offering.cue,
    weekdays: offering.weekdays,
    period: offering.period ?? "anytime",
    link: offering.link,
    start_date: offering.from ? `${year}-${offering.from}` : season.start,
    end_date: offering.to ? `${year}-${offering.to}` : season.end,
    is_reading: false,
  };
}

function findText(slug) {
  for (const { readings } of Object.values(plans)) {
    for (const reading of readings) {
      const entry = reading.entries.find(({ text }) => text === slug);
      if (entry) return { ...entry, reading_title: reading.title };
    }
  }
  return null;
}

const seasonModel = {
  plans,
  getSeason,
  getUpcoming,
  findUpcoming,
  getPhase,
  getName,
  getItemSlug,
  getReadingSlug,
  findReading,
  getReadingEntry,
  getChoice,
  findText,
};

export default seasonModel;
