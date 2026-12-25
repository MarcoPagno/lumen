import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";
import database from "infra/database.js";
import readingGoalModel from "models/reading-goal.js";
import penanceModel from "models/penance.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

async function send(session, goal, body, path = "") {
  return await fetch(
    `${webserver.origin}/api/v1/reading-goals/${goal.id}${path}`,
    {
      method: path ? "POST" : "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: `session_id=${session.token}`,
      },
      body: JSON.stringify(body),
    },
  );
}

async function createGoalStartedDaysAgo(user, days, deadlineOffset) {
  const goal = await orchestrator.createReadingGoal(user);
  await database.query({
    text: `UPDATE reading_goals SET start_date = $2, deadline_date = $3 WHERE id = $1;`,
    values: [
      goal.id,
      orchestrator.addDays(-days),
      orchestrator.addDays(deadlineOffset),
    ],
  });
  return goal;
}

// 100 pages, 10 per day, with `days` days behind on which nothing was read.
async function createPacedGoal(user, days, missed_day_policy) {
  const goal = await orchestrator.createReadingGoal(user, {
    pages_per_day: 10,
    missed_day_policy,
  });
  await database.query({
    text: `UPDATE reading_goals SET start_date = $2, plan_start_date = $2 WHERE id = $1;`,
    values: [goal.id, orchestrator.addDays(-days)],
  });
  return goal;
}

async function findGoal(user) {
  const [goal] = await readingGoalModel.findActiveByUser(user.id);
  return goal;
}

describe("Missed days", () => {
  test("readjusting keeps the pages per day and moves the forecast", async () => {
    const { user } = await orchestrator.createUserActivateAndReturnSession();
    await createPacedGoal(user, 2, "readjust");
    expect(await findGoal(user)).toMatchObject({
      today_target_pages: 10,
      today_carried_pages: 0,
      forecast_date: orchestrator.addDays(9),
    });
  });

  test("catching up adds what was missed and keeps the forecast", async () => {
    const { user, session } =
      await orchestrator.createUserActivateAndReturnSession();
    const goal = await createPacedGoal(user, 2, "catch_up");
    expect(await findGoal(user)).toMatchObject({
      yesterday_target_pages: 20,
      today_target_pages: 30,
      today_carried_pages: 20,
      forecast_date: orchestrator.addDays(7),
    });

    // Read yesterday and forgot to log it: only the rest is still owed.
    await send(
      session,
      goal,
      { pages_read: 15, log_date: orchestrator.addDays(-1) },
      "/logs",
    );
    expect(await findGoal(user)).toMatchObject({
      today_target_pages: 15,
      today_carried_pages: 5,
    });
  });

  test("a light day adds nothing to catch up", async () => {
    const { user } = await orchestrator.createUserActivateAndReturnSession();
    await createPacedGoal(user, 1, "catch_up");
    await database.query({
      text: `INSERT INTO routine_light_days (user_id, light_date) VALUES ($1, $2);`,
      values: [user.id, orchestrator.addDays(-1)],
    });
    expect(await findGoal(user)).toMatchObject({ today_target_pages: 10 });
  });

  test("adjusting the goal starts clean, and lasts after logging again", async () => {
    const { user, session } =
      await orchestrator.createUserActivateAndReturnSession();
    const goal = await createPacedGoal(user, 3, "catch_up");
    expect(await findGoal(user)).toMatchObject({ today_target_pages: 40 });

    const response = await send(session, goal, { pages_per_day: 5 });
    expect(response.status).toBe(200);
    const adjusted = { today_target_pages: 5, today_carried_pages: 0 };
    expect(await findGoal(user)).toMatchObject({
      ...adjusted,
      missed_day_policy: "catch_up",
    });

    await send(
      session,
      goal,
      { pages_read: 2, log_date: orchestrator.addDays(-1) },
      "/logs",
    );
    expect(await findGoal(user)).toMatchObject(adjusted);
  });

  test("a goal can change between a deadline and pages per day", async () => {
    const { user, session } =
      await orchestrator.createUserActivateAndReturnSession();
    const goal = await createGoalStartedDaysAgo(user, 6, -3);
    expect(await findGoal(user)).toMatchObject({ is_overdue: true });

    await send(session, goal, { pages_per_day: 20 });
    expect(await findGoal(user)).toMatchObject({
      is_overdue: false,
      deadline_date: null,
      today_target_pages: 20,
      forecast_date: orchestrator.addDays(4),
    });

    await send(session, goal, { deadline_date: orchestrator.addDays(9) });
    expect(await findGoal(user)).toMatchObject({
      pages_per_day: null,
      today_target_pages: 10,
    });

    const invalid = await send(session, goal, { pages_per_day: 101 });
    expect(invalid.status).toBe(400);
  });
});

describe("Reading goals over several days", () => {
  test("days on which the app was not opened count, with a single penance", async () => {
    const { user } = await orchestrator.createUserActivateAndReturnSession();
    await createGoalStartedDaysAgo(user, 4, 5);

    const [goal] = await readingGoalModel.findActiveByUser(user.id);
    expect(goal.today_target_pages).toBe(17); // 100 pages / 6 days
    expect(goal.yesterday_target_pages).toBe(15); // 100 pages / 7 days

    expect(await penanceModel.evaluateMissedGoalsForUser(user.id)).toHaveLength(
      1,
    );
    expect(await penanceModel.evaluateMissedGoalsForUser(user.id)).toHaveLength(
      0,
    );
    expect(await readingGoalModel.getStreak(user.id)).toBe(0);
  });

  test("logging yesterday late fixes the streak, the quota and the penance", async () => {
    const { user, session } =
      await orchestrator.createUserActivateAndReturnSession();
    const goal = await createGoalStartedDaysAgo(user, 1, 3); // 20 per day
    await penanceModel.evaluateMissedGoalsForUser(user.id);

    const response = await send(
      session,
      goal,
      { pages_read: 40, log_date: orchestrator.addDays(-1) },
      "/logs",
    );
    expect(response.status).toBe(200);

    const [updated] = await readingGoalModel.findActiveByUser(user.id);
    expect(updated.today_target_pages).toBe(15); // 60 pages / 4 days
    expect(await readingGoalModel.getStreak(user.id)).toBe(1);
    expect(
      await penanceModel.listByUser(user.id, { status: "pending" }),
    ).toHaveLength(0);
  });

  test("an overdue goal asks for nothing until it gets a new deadline", async () => {
    const { user, session } =
      await orchestrator.createUserActivateAndReturnSession();
    const goal = await createGoalStartedDaysAgo(user, 6, -3);

    const [overdue] = await readingGoalModel.findActiveByUser(user.id);
    expect(overdue.is_overdue).toBe(true);
    expect(overdue.today_log_id).toBeNull();

    const response = await send(session, goal, {
      deadline_date: orchestrator.addDays(9),
    });
    expect(response.status).toBe(200);

    const [extended] = await readingGoalModel.findActiveByUser(user.id);
    expect(extended.is_overdue).toBe(false);
    expect(extended.today_target_pages).toBe(10);
    expect(extended.yesterday_target_pages).toBeNull();
  });

  test("an abandoned goal leaves the list and gives no penance", async () => {
    const { user, session } =
      await orchestrator.createUserActivateAndReturnSession();
    const goal = await createGoalStartedDaysAgo(user, 2, 5);
    await readingGoalModel.findActiveByUser(user.id);

    await send(session, goal, { status: "abandoned" });
    expect(await readingGoalModel.findActiveByUser(user.id)).toEqual([]);
    expect(await penanceModel.evaluateMissedGoalsForUser(user.id)).toEqual([]);
  });

  test("an abandoned goal takes no more pages", async () => {
    const { user, session } =
      await orchestrator.createUserActivateAndReturnSession();
    const goal = await orchestrator.createReadingGoal(user);
    await send(session, goal, { pages_read: 10 }, "/logs");
    await send(session, goal, { status: "abandoned" });

    const response = await send(session, goal, { pages_read: 20 }, "/logs");
    expect(response.status).toBe(400);
    expect(await readingGoalModel.findActiveByUser(user.id)).toEqual([]);
  });

  test("a light day doesn't break the streak", async () => {
    const { user } = await orchestrator.createUserActivateAndReturnSession();
    const goal = await createGoalStartedDaysAgo(user, 2, 5);
    await readingGoalModel.findActiveByUser(user.id);
    await database.query({
      text: `UPDATE reading_goal_logs SET confirmed = true WHERE goal_id = $1 AND log_date = $2;`,
      values: [goal.id, orchestrator.addDays(-2)],
    });
    expect(await readingGoalModel.getStreak(user.id)).toBe(0);

    await database.query({
      text: `INSERT INTO routine_light_days (user_id, light_date) VALUES ($1, $2);`,
      values: [user.id, orchestrator.addDays(-1)],
    });
    expect(await readingGoalModel.getStreak(user.id)).toBe(1);
  });

  test("a wrong number can be corrected, even after finishing the book", async () => {
    const { user, session } =
      await orchestrator.createUserActivateAndReturnSession();
    const goal = await orchestrator.createReadingGoal(user);

    const tooMany = await send(session, goal, { pages_read: 500 }, "/logs");
    expect(tooMany.status).toBe(400);

    await send(session, goal, { pages_read: 100 }, "/logs");
    const corrected = await send(session, goal, { pages_read: 10 }, "/logs");
    expect((await corrected.json()).goal).toMatchObject({
      status: "active",
      pages_read: 10,
    });
  });

  test("rejects another user's goal and another user's book", async () => {
    const { user: owner } =
      await orchestrator.createUserActivateAndReturnSession();
    const { user, session } =
      await orchestrator.createUserActivateAndReturnSession();
    const goal = await orchestrator.createReadingGoal(owner);
    const book = await orchestrator.createBook(owner);

    expect((await send(session, goal, { status: "abandoned" })).status).toBe(
      404,
    );
    await expect(
      orchestrator.createReadingGoal(user, { book_id: book.id }),
    ).rejects.toThrow("Book not found");
  });
});
