import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";
import routineModel from "models/routine.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

async function send(method, session, body, itemId) {
  return await fetch(
    `${webserver.origin}/api/v1/routine/items${itemId ? `/${itemId}` : ""}`,
    {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(session && { Cookie: `session_id=${session.token}` }),
      },
      ...(body && { body: JSON.stringify(body) }),
    },
  );
}

describe("/api/v1/routine/items", () => {
  test("Anonymous user receives 403", async () => {
    expect((await send("GET")).status).toBe(403);
    expect((await send("POST", null, { title: "Item" })).status).toBe(403);
  });

  test("creates, edits and archives an item", async () => {
    const { session } = await orchestrator.createUserActivateAndReturnSession();

    const created = await send("POST", session, {
      title: "  Ginástica ",
      period: "morning",
      weekdays: [5, 1, 3],
    });
    expect(created.status).toBe(201);
    const item = await created.json();
    expect(item).toMatchObject({
      title: "Ginástica",
      period: "morning",
      weekdays: [1, 3, 5],
      due_date: null,
      penance_on_miss: false,
    });

    const updated = await send(
      "PATCH",
      session,
      { penance_on_miss: true, cue: "Depois da oração" },
      item.id,
    );
    expect(await updated.json()).toMatchObject({
      title: "Ginástica",
      cue: "Depois da oração",
      penance_on_miss: true,
    });

    expect((await send("DELETE", session, null, item.id)).status).toBe(200);
    const items = await (await send("GET", session)).json();
    expect(items.find(({ id }) => id === item.id)).toBeUndefined();
    expect((await send("DELETE", session, null, item.id)).status).toBe(404);
  });

  test("brings back an archived ready-made item without duplicating it", async () => {
    const { user, session } =
      await orchestrator.createUserActivateAndReturnSession();
    const terco = (await routineModel.findAllItems(user.id)).find(
      (item) => item.template_slug === "terco",
    );
    await routineModel.archiveItem(terco.id, user.id);

    const response = await send("POST", session, { template_slug: "terco" });
    expect((await response.json()).id).toBe(terco.id);
  });

  test("validates the input and the owner", async () => {
    const { session } = await orchestrator.createUserActivateAndReturnSession();
    const { user: other } =
      await orchestrator.createUserActivateAndReturnSession();
    const foreign = await routineModel.createItem(other.id, { title: "Dele" });

    for (const body of [
      { title: "a" },
      { title: "Item", period: "night" },
      { title: "Item", weekdays: [] },
      { title: "Item", weekdays: [7] },
      { title: "Item", due_date: "2027-02-31" },
      { template_slug: "inexistente" },
    ]) {
      expect((await send("POST", session, body)).status).toBe(400);
    }
    expect(
      (await send("PATCH", session, { title: "Meu" }, foreign.id)).status,
    ).toBe(404);
  });
});
