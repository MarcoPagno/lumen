import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";
import readingGoalModel from "models/reading-goal.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

describe("POST /api/v1/reading-goals/[goal_id]/logs", () => {
  describe("Anonymous user", () => {
    test("receives 403", async () => {
      const response = await fetch(
        `${webserver.origin}/api/v1/reading-goals/00000000-0000-4000-8000-000000000000/logs`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pages_read: 10 }),
        },
      );
      expect(response.status).toBe(403);
    });
  });

  describe("Authenticated user", () => {
    test("not confirming today's quota raises tomorrow's quota", async () => {
      const { user, session } =
        await orchestrator.createUserActivateAndReturnSession();

      const goal = await readingGoalModel.create(user.id, {
        title: "Suma Teológica",
        total_pages: 100,
        deadline_date: orchestrator.addDays(4),
      });

      const response = await fetch(
        `${webserver.origin}/api/v1/reading-goals/${goal.id}/logs`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `session_id=${session.token}`,
          },
          body: JSON.stringify({ pages_read: 0 }),
        },
      );
      expect(response.status).toBe(200);

      const responseBody = await response.json();
      expect(responseBody.goal.pages_read).toBe(0);
      expect(responseBody.log.target_pages).toBe(20);
      expect(responseBody.log.confirmed).toBe(false);

      const tomorrowLog = await readingGoalModel.getOrCreateLogForDate(
        goal.id,
        orchestrator.addDays(1),
      );
      // 100 pages still left, 4 remaining days from tomorrow -> ceil(100/4) = 25
      expect(tomorrowLog.target_pages).toBe(25);
    });

    test("reading ahead of pace lowers a future day's quota", async () => {
      const { user, session } =
        await orchestrator.createUserActivateAndReturnSession();

      const goal = await readingGoalModel.create(user.id, {
        title: "A Cidade de Deus",
        total_pages: 100,
        deadline_date: orchestrator.addDays(4),
      });

      const response = await fetch(
        `${webserver.origin}/api/v1/reading-goals/${goal.id}/logs`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `session_id=${session.token}`,
          },
          body: JSON.stringify({ pages_read: 60 }),
        },
      );
      expect(response.status).toBe(200);
      const responseBody = await response.json();
      expect(responseBody.goal.pages_read).toBe(60);
      expect(responseBody.log.confirmed).toBe(true);

      const dayAfterTomorrowLog = await readingGoalModel.getOrCreateLogForDate(
        goal.id,
        orchestrator.addDays(2),
      );
      // 40 pages left, 3 remaining days from day+2 -> ceil(40/3) = 14
      expect(dayAfterTomorrowLog.target_pages).toBe(14);
    });

    test("completes the goal once total pages are read", async () => {
      const { user, session } =
        await orchestrator.createUserActivateAndReturnSession();

      const goal = await readingGoalModel.create(user.id, {
        title: "Livro curto",
        total_pages: 50,
        deadline_date: orchestrator.addDays(2),
      });

      const response = await fetch(
        `${webserver.origin}/api/v1/reading-goals/${goal.id}/logs`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `session_id=${session.token}`,
          },
          body: JSON.stringify({ pages_read: 50 }),
        },
      );
      expect(response.status).toBe(200);
      const responseBody = await response.json();
      expect(responseBody.goal.status).toBe("completed");
      expect(responseBody.log.confirmed).toBe(true);
    });

    test("returns 404 when logging progress on another user's goal", async () => {
      const { user: owner } =
        await orchestrator.createUserActivateAndReturnSession();
      const { session: otherSession } =
        await orchestrator.createUserActivateAndReturnSession();

      const goal = await readingGoalModel.create(owner.id, {
        title: "Livro de outro usuário",
        total_pages: 100,
        deadline_date: orchestrator.addDays(10),
      });

      const response = await fetch(
        `${webserver.origin}/api/v1/reading-goals/${goal.id}/logs`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `session_id=${otherSession.token}`,
          },
          body: JSON.stringify({ pages_read: 10 }),
        },
      );
      expect(response.status).toBe(404);
    });

    test("returns 400 when `pages_read` is negative", async () => {
      const { user, session } =
        await orchestrator.createUserActivateAndReturnSession();

      const goal = await readingGoalModel.create(user.id, {
        title: "Livro qualquer",
        total_pages: 100,
        deadline_date: orchestrator.addDays(10),
      });

      const response = await fetch(
        `${webserver.origin}/api/v1/reading-goals/${goal.id}/logs`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `session_id=${session.token}`,
          },
          body: JSON.stringify({ pages_read: -5 }),
        },
      );
      expect(response.status).toBe(400);
    });
  });
});
