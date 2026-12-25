import localDate from "infra/date.js";
import readingGoalModel from "models/reading-goal.js";

describe("readingGoalModel.calculateTarget", () => {
  const goal = {
    totalPages: 100,
    pagesRead: 0,
    deadlineDate: "2026-01-05",
    date: "2026-01-01",
  };

  test("splits the remaining pages between the days left, counting today", () => {
    expect(readingGoalModel.calculateTarget(goal)).toBe(20);
  });

  test("grows when a day is missed and shrinks when reading ahead", () => {
    const nextDay = { ...goal, date: "2026-01-02" };
    expect(readingGoalModel.calculateTarget(nextDay)).toBe(25);
    expect(
      readingGoalModel.calculateTarget({ ...nextDay, pagesRead: 60 }),
    ).toBe(10);
  });

  test("asks for nothing once the book is finished or the deadline passed", () => {
    expect(readingGoalModel.calculateTarget({ ...goal, pagesRead: 100 })).toBe(
      0,
    );
    expect(
      readingGoalModel.calculateTarget({ ...goal, date: "2026-01-06" }),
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
