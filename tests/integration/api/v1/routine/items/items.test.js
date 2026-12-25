import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";
import database from "infra/database.js";
import routineModel from "models/routine.js";
import seasonModel from "models/season.js";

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

  describe("of a season", () => {
    const today = orchestrator.addDays(0);
    const [season] = seasonModel.getUpcoming(today);
    const choose = async (session, slug) =>
      await send("POST", session, {
        season: season.key,
        template_slug: seasonModel.getItemSlug(season, slug),
      });
    const list = async (session) =>
      (await (await send("GET", session)).json()).filter((item) => item.season);
    const start = season.start > today ? season.start : today;

    test("last only as long as the season", async () => {
      const { user, session } =
        await orchestrator.createUserActivateAndReturnSession();
      const [offering] = seasonModel.plans[season.slug].offerings.filter(
        ({ from }) => !from,
      );

      const chosen = await choose(session, offering.slug);
      expect(chosen.status).toBe(201);
      expect(await chosen.json()).toMatchObject({
        title: offering.title,
        season: season.key,
        start_date: start,
        end_date: season.end,
      });

      const own = await send("POST", session, {
        season: season.key,
        title: "Banho frio",
        penance_on_miss: true,
      });
      expect(await own.json()).toMatchObject({
        season: season.key,
        start_date: start,
        end_date: season.end,
        penance_on_miss: true,
      });
      expect(await list(session)).toHaveLength(2);

      await database.query({
        text: `
          UPDATE routine_items
          SET start_date = $2, end_date = $3, penance_since = $2
          WHERE user_id = $1 AND season IS NOT NULL;`,
        values: [user.id, orchestrator.addDays(-6), orchestrator.addDays(-3)],
      });
      expect(await list(session)).toHaveLength(0);
      const titlesOn = async (offset) =>
        (
          await routineModel.getDay(user.id, orchestrator.addDays(offset))
        ).items.map(({ title }) => title);
      expect(await titlesOn(0)).not.toContain("Banho frio");
      expect(await titlesOn(-3)).toContain("Banho frio");
    });

    test("have a single reading, and can be chosen again", async () => {
      const { session } =
        await orchestrator.createUserActivateAndReturnSession();
      const [first, second] = seasonModel.plans[season.slug].readings.map(
        ({ slug }) => `leitura-${slug}`,
      );
      for (const slug of [first, second, first]) {
        expect((await choose(session, slug)).status).toBe(201);
        const items = await list(session);
        expect(items.map((item) => item.template_slug)).toEqual([
          seasonModel.getItemSlug(season, slug),
        ]);
      }
    });

    test("reject other seasons, unknown offerings and one-off tasks", async () => {
      const { session } =
        await orchestrator.createUserActivateAndReturnSession();
      expect((await choose(session, "nada")).status).toBe(400);
      for (const body of [
        { season: "lent-2020", title: "Atrasado" },
        { season: "x", title: "Inexistente" },
        { season: season.key, title: "Uma vez", due_date: today },
      ]) {
        expect((await send("POST", session, body)).status).toBe(400);
      }
    });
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
