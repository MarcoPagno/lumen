const DEFAULT_TIMEZONE = "America/Sao_Paulo";
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

function getTimezone() {
  return process.env.APP_TIMEZONE || DEFAULT_TIMEZONE;
}

function toLocalDateOnlyString(date, timeZone = getTimezone()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function getTodayDateOnly() {
  return toLocalDateOnlyString(new Date());
}

// Date-only values are "YYYY-MM-DD" strings, and the arithmetic is done in UTC
// so that daylight saving time never shifts a day.
function toUTC(dateOnlyString) {
  return new Date(`${dateOnlyString}T00:00:00.000Z`);
}

function addDays(dateOnlyString, days) {
  return new Date(toUTC(dateOnlyString).getTime() + days * DAY_IN_MILLISECONDS)
    .toISOString()
    .slice(0, 10);
}

function diffInDays(fromDateOnly, toDateOnly) {
  return Math.round(
    (toUTC(toDateOnly) - toUTC(fromDateOnly)) / DAY_IN_MILLISECONDS,
  );
}

function getWeekday(dateOnlyString) {
  return toUTC(dateOnlyString).getUTCDay();
}

function isValidDateOnly(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = toUTC(value);
  return !Number.isNaN(date.getTime()) && addDays(value, 0) === value;
}

const date = {
  getTimezone,
  toLocalDateOnlyString,
  getTodayDateOnly,
  addDays,
  diffInDays,
  getWeekday,
  isValidDateOnly,
};

export default date;
