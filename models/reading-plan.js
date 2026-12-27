import localDate from "infra/date.js";

// `readjust` spreads what was missed over the next days (or moves the
// forecast); `catch_up` asks for all of it on the next day.
const MISSED_DAY_POLICIES = ["readjust", "catch_up"];

// Quota for one day. `pagesRead` doesn't include that day, and `carriedPages`
// is what was left owed by the day before. With a deadline, the rest is divided
// by the days left; after it there is no quota until a new date is picked.
function calculateTarget({
  totalPages,
  pagesRead,
  deadlineDate,
  pagesPerDay,
  carriedPages = 0,
  date,
}) {
  const remainingPages = Math.max(totalPages - pagesRead, 0);
  const carried = Math.min(carriedPages, remainingPages);
  const otherPages = remainingPages - carried;

  if (pagesPerDay) return carried + Math.min(pagesPerDay, otherPages);

  const remainingDays = localDate.diffInDays(date, deadlineDate) + 1;
  if (remainingDays <= 0) return 0;
  return carried + Math.ceil(otherPages / remainingDays);
}

// Pages the day after still owes, given the log of the day before. Nothing new
// is owed for a light day.
function calculateCarriedPages(previousLog, isLightDay) {
  const owed = isLightDay
    ? previousLog.carried_pages
    : previousLog.target_pages;
  return Math.max(owed - previousLog.pages_read, 0);
}

// The day the book ends at this pace, counting what is still to read today.
// Here `pagesRead` includes `pagesReadToday`.
function getForecastDate({
  totalPages,
  pagesRead,
  pagesReadToday = 0,
  pagesPerDay,
  carriedPages = 0,
  date,
}) {
  const target = calculateTarget({
    totalPages,
    pagesRead: pagesRead - pagesReadToday,
    pagesPerDay,
    carriedPages,
    date,
  });
  const leftForToday = Math.max(target - pagesReadToday, 0);
  const leftForLater = Math.max(totalPages - pagesRead - leftForToday, 0);
  return localDate.addDays(date, Math.ceil(leftForLater / pagesPerDay));
}

const readingPlanModel = {
  MISSED_DAY_POLICIES,
  calculateTarget,
  calculateCarriedPages,
  getForecastDate,
};

export default readingPlanModel;
