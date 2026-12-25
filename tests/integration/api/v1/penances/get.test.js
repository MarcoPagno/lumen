import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";
import database from "infra/database.js";
import readingGoalModel from "models/reading-goal.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

describe("GET /api/v1/penances", () => {
  describe("Anonymous user", () => {
    test("receives 403", async () => {
      const response = await fetch(`${webserver.origin}/api/v1/penances`);
      expect(response.status).toBe(403);
    });
  });

  describe("Authenticated user", () => {
    test("assigns a penance when yesterday's reading quota was missed", async () => {
      const { user, session } =
        await orchestrator.createUserActivateAndReturnSession();

      const goal = await readingGoalModel.create(user.id, {
        title: "Imitação de Cristo",
        total_pages: 100,
        deadline_date: orchestrator.addDays(10),
      });

      const yesterday = orchestrator.addDays(-1);
      await readingGoalModel.getOrCreateLogForDate(goal.id, yesterday);

      const response = await fetch(`${webserver.origin}/api/v1/penances`, {
        headers: { Cookie: `session_id=${session.token}` },
      });
      expect(response.status).toBe(200);

      const responseBody = await response.json();
      expect(responseBody).toHaveLength(1);
      expect(responseBody[0].status).toBe("pending");
      expect(responseBody[0].source).toBe("reading_goal");
      expect(responseBody[0].assigned_date).toBe(yesterday);
      expect(responseBody[0].description).toEqual(expect.any(String));

      // Calling it again must not create a duplicate penance for the same day.
      const secondResponse = await fetch(
        `${webserver.origin}/api/v1/penances`,
        { headers: { Cookie: `session_id=${session.token}` } },
      );
      const secondBody = await secondResponse.json();
      expect(secondBody).toHaveLength(1);
      expect(secondBody[0].id).toBe(responseBody[0].id);
    });

    test("does not assign a penance when yesterday's quota was confirmed", async () => {
      const { user, session } =
        await orchestrator.createUserActivateAndReturnSession();

      const goal = await readingGoalModel.create(user.id, {
        title: "Livro cumprido",
        total_pages: 100,
        deadline_date: orchestrator.addDays(10),
      });

      const yesterday = orchestrator.addDays(-1);
      const log = await readingGoalModel.getOrCreateLogForDate(
        goal.id,
        yesterday,
      );
      await database.query({
        text: `UPDATE reading_goal_logs SET confirmed = true WHERE id = $1;`,
        values: [log.id],
      });

      const response = await fetch(`${webserver.origin}/api/v1/penances`, {
        headers: { Cookie: `session_id=${session.token}` },
      });
      expect(response.status).toBe(200);
      const responseBody = await response.json();
      expect(responseBody).toHaveLength(0);
    });

    test("filters by status", async () => {
      const { session } =
        await orchestrator.createUserActivateAndReturnSession();

      const response = await fetch(
        `${webserver.origin}/api/v1/penances?status=invalid`,
        { headers: { Cookie: `session_id=${session.token}` } },
      );
      expect(response.status).toBe(400);
    });

    test("does not list another user's penances", async () => {
      const { user: owner } =
        await orchestrator.createUserActivateAndReturnSession();
      const { session: otherSession } =
        await orchestrator.createUserActivateAndReturnSession();

      const goal = await readingGoalModel.create(owner.id, {
        title: "Livro do outro",
        total_pages: 100,
        deadline_date: orchestrator.addDays(10),
      });
      await readingGoalModel.getOrCreateLogForDate(
        goal.id,
        orchestrator.addDays(-1),
      );

      const response = await fetch(`${webserver.origin}/api/v1/penances`, {
        headers: { Cookie: `session_id=${otherSession.token}` },
      });
      const responseBody = await response.json();
      expect(responseBody).toHaveLength(0);
    });
  });
});
