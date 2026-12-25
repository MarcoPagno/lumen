import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";
import database from "infra/database.js";
import routineModel from "models/routine.js";
import penanceModel from "models/penance.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

async function check(session, body) {
  return await fetch(`${webserver.origin}/api/v1/routine/checks`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(session && { Cookie: `session_id=${session.token}` }),
    },
    body: JSON.stringify(body),
  });
}

async function createCommitmentStartedDaysAgo(user, days) {
  const item = await routineModel.createItem(user.id, {
    title: "Acordar às 6h",
    penance_on_miss: true,
  });
  await database.query({
    text: `UPDATE routine_items SET start_date = $2, penance_since = $2 WHERE id = $1;`,
    values: [item.id, orchestrator.addDays(-days)],
  });
  return item;
}

describe("POST /api/v1/routine/checks", () => {
  test("Anonymous user receives 403", async () => {
    expect((await check(null, {})).status).toBe(403);
  });

  test("checks and unchecks an item", async () => {
    const { user, session } =
      await orchestrator.createUserActivateAndReturnSession();
    const item = await routineModel.createItem(user.id, { title: "Terço" });

    for (const isDone of [true, true, false]) {
      const response = await check(session, {
        item_id: item.id,
        is_done: isDone,
      });
      expect(response.status).toBe(200);
      const day = await routineModel.getDay(user.id);
      expect(day.items.find(({ id }) => id === item.id).is_done).toBe(isDone);
    }
  });

  test("checks an obligation of the Church", async () => {
    const { user, session } =
      await orchestrator.createUserActivateAndReturnSession();
    await check(session, { obligation_key: "mass", is_done: true });
    expect((await routineModel.getDay(user.id)).obligation_checks).toEqual([
      "mass",
    ]);

    const invalid = await check(session, {
      obligation_key: "x",
      is_done: true,
    });
    expect(invalid.status).toBe(400);
  });

  test("rejects another user's item, automatic items and old dates", async () => {
    const { user: owner } =
      await orchestrator.createUserActivateAndReturnSession();
    const { user, session } =
      await orchestrator.createUserActivateAndReturnSession();
    const foreign = await routineModel.createItem(owner.id, { title: "Dele" });
    const own = await routineModel.createItem(user.id, { title: "Meu" });
    const automatic = await routineModel.createItem(user.id, {
      template_slug: "diario",
    });

    const send = async (body) =>
      (await check(session, { is_done: true, ...body })).status;
    expect(await send({ item_id: foreign.id })).toBe(404);
    expect(await send({ item_id: automatic.id })).toBe(400);
    expect(
      await send({ item_id: own.id, date: orchestrator.addDays(-2) }),
    ).toBe(400);
  });

  test("a missed commitment gives a single penance, which a late check removes", async () => {
    const { user, session } =
      await orchestrator.createUserActivateAndReturnSession();
    const item = await createCommitmentStartedDaysAgo(user, 5);

    const assigned = await penanceModel.evaluateMissedGoalsForUser(user.id);
    expect(assigned).toHaveLength(1);
    expect(assigned[0].source).toBe("routine_item");
    expect(assigned[0].assigned_date).toBe(orchestrator.addDays(-1));
    expect(await penanceModel.evaluateMissedGoalsForUser(user.id)).toHaveLength(
      0,
    );

    await check(session, {
      item_id: item.id,
      date: orchestrator.addDays(-1),
      is_done: true,
    });
    expect(
      await penanceModel.listByUser(user.id, { status: "pending" }),
    ).toHaveLength(0);
  });

  test("changing the schedule doesn't charge past days", async () => {
    const { user } = await orchestrator.createUserActivateAndReturnSession();
    const item = await createCommitmentStartedDaysAgo(user, 5);
    await routineModel.updateItem(item.id, user.id, { weekdays: [0, 3] });
    await routineModel.updateItem(item.id, user.id, {
      weekdays: [0, 1, 2, 3, 4, 5, 6],
    });
    expect(await penanceModel.evaluateMissedGoalsForUser(user.id)).toEqual([]);
  });

  test("an item brought back doesn't charge the days it was away", async () => {
    const { user } = await orchestrator.createUserActivateAndReturnSession();
    const item = await routineModel.createItem(user.id, {
      template_slug: "terco",
    });
    await database.query({
      text: `
        UPDATE routine_items
        SET start_date = $2, penance_since = $2, archived_date = $3
        WHERE id = $1;`,
      values: [item.id, orchestrator.addDays(-6), orchestrator.addDays(-4)],
    });
    const restored = await routineModel.createItem(user.id, {
      template_slug: "terco",
    });
    expect(restored.penance_since).toBe(orchestrator.addDays(0));
    expect(await penanceModel.evaluateMissedGoalsForUser(user.id)).toEqual([]);
  });

  test("ordinary items never give a penance", async () => {
    const { user } = await orchestrator.createUserActivateAndReturnSession();
    await routineModel.getDay(user.id);
    await database.query({
      text: `UPDATE routine_items SET start_date = $2 WHERE user_id = $1;`,
      values: [user.id, orchestrator.addDays(-5)],
    });
    expect(await penanceModel.evaluateMissedGoalsForUser(user.id)).toEqual([]);
  });
});
