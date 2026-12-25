import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";
import routineModel from "models/routine.js";
import diaryModel from "models/diary.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

async function getRoutine(session, query = "") {
  const response = await fetch(`${webserver.origin}/api/v1/routine${query}`, {
    headers: { Cookie: `session_id=${session.token}` },
  });
  return { response, body: await response.json() };
}

describe("GET /api/v1/routine", () => {
  describe("Anonymous user", () => {
    test("receives 403", async () => {
      const response = await fetch(`${webserver.origin}/api/v1/routine`);
      expect(response.status).toBe(403);
    });
  });

  describe("Authenticated user", () => {
    test("starts with the ready-made items, only once", async () => {
      const { session } =
        await orchestrator.createUserActivateAndReturnSession();

      const [first, second] = await Promise.all([
        getRoutine(session),
        getRoutine(session),
      ]);
      expect(first.response.status).toBe(200);
      expect(second.response.status).toBe(200);

      const { body } = await getRoutine(session);
      expect(body.items.map((item) => item.template_slug)).toEqual([
        "oferecimento",
        "meditacao",
        "angelus",
        "terco",
        "exame",
        "diario",
      ]);
      expect(body.week).toHaveLength(7);
      expect(body.week[6]).toEqual({
        date: body.date,
        done: 0,
        total: body.items.length,
      });
    });

    test("checks the automatic items from what the user did in the app", async () => {
      const { user, session } =
        await orchestrator.createUserActivateAndReturnSession();
      await orchestrator.createReadingGoal(user);

      const before = await getRoutine(session);
      const find = (body, slug) =>
        body.items.find((item) => item.template_slug === slug);
      expect(find(before.body, "leitura").is_done).toBe(false);
      expect(find(before.body, "diario").is_done).toBe(false);

      await diaryModel.create(user.id, { content: "Dia bom" });

      const after = await getRoutine(session);
      expect(find(after.body, "diario").is_done).toBe(true);
      expect(find(after.body, "leitura").is_done).toBe(false);
    });

    test("shows a one-off task from its date until it is done", async () => {
      const { user, session } =
        await orchestrator.createUserActivateAndReturnSession();
      await routineModel.createItem(user.id, {
        title: "Ligar para o padrinho",
        due_date: orchestrator.addDays(0),
      });
      await routineModel.createItem(user.id, {
        title: "Só amanhã",
        due_date: orchestrator.addDays(1),
      });

      const { body } = await getRoutine(session);
      const titles = body.items.map((item) => item.title);
      expect(titles).toContain("Ligar para o padrinho");
      expect(titles).not.toContain("Só amanhã");
    });

    test("keeps only the essential items on a light day", async () => {
      const { user, session } =
        await orchestrator.createUserActivateAndReturnSession();
      await getRoutine(session);
      await routineModel.updateSettings(user.id, { is_light_day: true });

      const { body } = await getRoutine(session);
      expect(body.is_light_day).toBe(true);
      expect(body.items.map((item) => item.template_slug)).toEqual([
        "oferecimento",
        "exame",
      ]);
    });

    test("keeps a task added on a light day", async () => {
      const { user } = await orchestrator.createUserActivateAndReturnSession();
      await routineModel.updateSettings(user.id, { is_light_day: true });
      await routineModel.createItem(user.id, {
        title: "Ligar para o médico",
        due_date: orchestrator.addDays(0),
      });
      const { items } = await routineModel.getDay(user.id);
      expect(items.map(({ title }) => title)).toContain("Ligar para o médico");
    });

    test("returns 400 for a date outside the last seven days", async () => {
      const { session } =
        await orchestrator.createUserActivateAndReturnSession();
      for (const date of [
        orchestrator.addDays(1),
        orchestrator.addDays(-7),
        "x",
      ]) {
        const { response } = await getRoutine(session, `?date=${date}`);
        expect(response.status).toBe(400);
      }
    });
  });
});
