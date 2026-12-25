import localDate from "infra/date.js";
import readingPlanModel from "models/reading-plan.js";

describe("readingPlanModel.calculateTarget", () => {
  const goal = {
    totalPages: 100,
    pagesRead: 0,
    deadlineDate: "2026-01-05",
    date: "2026-01-01",
  };

  test("splits the remaining pages between the days left, counting today", () => {
    expect(readingPlanModel.calculateTarget(goal)).toBe(20);
  });

  test("grows when a day is missed and shrinks when reading ahead", () => {
    const nextDay = { ...goal, date: "2026-01-02" };
    expect(readingPlanModel.calculateTarget(nextDay)).toBe(25);
    expect(
      readingPlanModel.calculateTarget({ ...nextDay, pagesRead: 60 }),
    ).toBe(10);
  });

  test("asks for nothing once the book is finished or the deadline passed", () => {
    expect(readingPlanModel.calculateTarget({ ...goal, pagesRead: 100 })).toBe(
      0,
    );
    expect(
      readingPlanModel.calculateTarget({ ...goal, date: "2026-01-06" }),
    ).toBe(0);
  });
});

describe("a goal of pages per day", () => {
  const goal = { totalPages: 100, pagesPerDay: 15, date: "2027-01-01" };

  test("always asks for the same, and never more than what is left", () => {
    expect(readingPlanModel.calculateTarget({ ...goal, pagesRead: 0 })).toBe(
      15,
    );
    expect(readingPlanModel.calculateTarget({ ...goal, pagesRead: 90 })).toBe(
      10,
    );
    expect(readingPlanModel.calculateTarget({ ...goal, pagesRead: 100 })).toBe(
      0,
    );
  });

  test("forecasts the last day, before and after today's reading", () => {
    const forecast = (values) =>
      readingPlanModel.getForecastDate({ ...goal, ...values });
    expect(forecast({ pagesRead: 0 })).toBe("2027-01-07"); // 7 days
    expect(forecast({ pagesRead: 15, pagesReadToday: 15 })).toBe("2027-01-07");
    expect(forecast({ pagesRead: 40, pagesReadToday: 40 })).toBe("2027-01-05");
    expect(forecast({ pagesRead: 100, pagesReadToday: 15 })).toBe("2027-01-01");
    // Owing yesterday's pages and reading them today keeps the date.
    expect(
      forecast({ pagesRead: 0, carriedPages: 15, date: "2027-01-02" }),
    ).toBe("2027-01-07");
    expect(forecast({ pagesRead: 0, date: "2027-01-02" })).toBe("2027-01-08");
  });
});

describe("pages carried from a missed day", () => {
  test("add to the quota of a deadline without changing the rest", () => {
    const goal = { totalPages: 100, pagesRead: 0, deadlineDate: "2027-01-10" };
    expect(
      readingPlanModel.calculateTarget({
        ...goal,
        date: "2027-01-02",
        carriedPages: 10,
      }),
    ).toBe(20);
  });

  test("are only what was left, and a light day adds nothing", () => {
    const log = { target_pages: 20, carried_pages: 5, pages_read: 3 };
    expect(readingPlanModel.calculateCarriedPages(log, false)).toBe(17);
    expect(readingPlanModel.calculateCarriedPages(log, true)).toBe(2);
    expect(
      readingPlanModel.calculateCarriedPages({ ...log, pages_read: 50 }, false),
    ).toBe(0);
  });
});

describe("infra/date", () => {
  test("adds and compares days across months and years", () => {
    expect(localDate.addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(localDate.addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(localDate.diffInDays("2026-12-24", "2027-01-03")).toBe(10);
  });

  test("rejects dates that do not exist", () => {
    expect(localDate.isValidDateOnly("2027-02-28")).toBe(true);
    expect(localDate.isValidDateOnly("2027-02-31")).toBe(false);
    expect(localDate.isValidDateOnly("2027-13-01")).toBe(false);
    expect(localDate.isValidDateOnly(undefined)).toBe(false);
  });
});
