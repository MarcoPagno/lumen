import localDate from "infra/date.js";
import readingPlanModel from "models/reading-plan.js";
import { formatDate, pluralize } from "utils/dates.js";

export const MISSED_DAY_OPTIONS = [
  {
    value: "readjust",
    label: "Readequar a meta",
    details: {
      pages: "A meta do dia continua igual, e a previsão de término avança.",
      deadline: "O que faltou se divide pelos dias que restam até a data.",
    },
  },
  {
    value: "catch_up",
    label: "Compensar no dia seguinte",
    details: {
      pages: "No dia seguinte você lê a meta do dia mais o que faltou.",
      deadline: "No dia seguinte você lê a meta do dia mais o que faltou.",
    },
  },
];

// Values of the plan form, new or from a goal that already exists.
export function getPlanValues(goal) {
  return {
    pace: goal?.deadline_date ? "deadline" : "pages",
    pages_per_day: goal?.pages_per_day ? String(goal.pages_per_day) : "",
    deadline_date: goal?.is_overdue ? "" : (goal?.deadline_date ?? ""),
    missed_day_policy: goal?.missed_day_policy ?? "readjust",
  };
}

export function toPlanInput(plan) {
  return {
    missed_day_policy: plan.missed_day_policy,
    ...(plan.pace === "pages"
      ? { pages_per_day: Number(plan.pages_per_day) }
      : { deadline_date: plan.deadline_date }),
  };
}

export function formatFullDate(date) {
  return formatDate(date, { day: "numeric", month: "long", year: "numeric" });
}

// What the plan means in practice, while it is being filled in: the forecast
// for a number of pages, or the pages a deadline asks for.
export function describePlan({
  plan,
  totalPages,
  pagesRead,
  pagesReadToday,
  date,
}) {
  if (!Number.isInteger(totalPages) || totalPages < 1) return null;

  if (plan.pace === "pages") {
    const pagesPerDay = Number(plan.pages_per_day);
    if (!Number.isInteger(pagesPerDay) || pagesPerDay < 1) return null;
    if (pagesPerDay > totalPages) return null;

    const forecast = readingPlanModel.getForecastDate({
      totalPages,
      pagesRead,
      pagesReadToday,
      pagesPerDay,
      date,
    });
    const days = localDate.diffInDays(date, forecast) + 1;
    return `Você termina em ${formatFullDate(forecast)} (${pluralize(days, "dia", "dias")}).`;
  }

  if (!localDate.isValidDateOnly(plan.deadline_date)) return null;
  if (plan.deadline_date < date) return null;

  const target = readingPlanModel.calculateTarget({
    totalPages,
    pagesRead: pagesRead - pagesReadToday,
    deadlineDate: plan.deadline_date,
    date,
  });
  return `Dá ${pluralize(target, "página", "páginas")} por dia.`;
}

export function describeTodayQuota({ target_pages, carried_pages }) {
  const total = pluralize(target_pages, "página", "páginas");
  return carried_pages > 0
    ? `${total}, sendo ${carried_pages} de dias anteriores`
    : total;
}
