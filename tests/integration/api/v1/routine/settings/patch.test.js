import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

async function patch(session, body) {
  return await fetch(`${webserver.origin}/api/v1/routine/settings`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...(session && { Cookie: `session_id=${session.token}` }),
    },
    body: JSON.stringify(body),
  });
}

describe("PATCH /api/v1/routine/settings", () => {
  test("Anonymous user receives 403", async () => {
    expect((await patch(null, {})).status).toBe(403);
  });

  test("saves each setting without touching the others", async () => {
    const { session } = await orchestrator.createUserActivateAndReturnSession();

    await patch(session, {
      weekly_focus: "Paciência",
      weekly_focus_cue: "Quando me interromperem, respirar antes de responder",
    });
    const response = await patch(session, {
      last_confession_date: orchestrator.addDays(-3),
      confession_interval_days: 15,
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      weekly_focus: "Paciência",
      weekly_focus_cue: "Quando me interromperem, respirar antes de responder",
      is_weekly_focus_current: true,
      last_confession_date: orchestrator.addDays(-3),
      confession_interval_days: 15,
    });

    const cleared = await patch(session, { last_confession_date: null });
    expect(await cleared.json()).toMatchObject({
      weekly_focus: "Paciência",
      last_confession_date: null,
      confession_interval_days: 15,
    });
  });

  test("returns 400 for a confession in the future or an invalid interval", async () => {
    const { session } = await orchestrator.createUserActivateAndReturnSession();
    for (const body of [
      { last_confession_date: orchestrator.addDays(1) },
      { confession_interval_days: 0 },
      { weekly_focus: 1 },
    ]) {
      expect((await patch(session, body)).status).toBe(400);
    }
  });
});
