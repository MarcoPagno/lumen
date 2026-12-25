import { version as uuidVersion } from "uuid";
import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

describe("POST /api/v1/reading-goals", () => {
  describe("Anonymous user", () => {
    test("receives 403", async () => {
      const response = await fetch(`${webserver.origin}/api/v1/reading-goals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "O Senhor dos Anéis",
          total_pages: 500,
          deadline_date: orchestrator.addDays(10),
        }),
      });
      expect(response.status).toBe(403);
    });
  });

  describe("Authenticated user", () => {
    test("creates a reading goal with today's quota already computed", async () => {
      const { session } =
        await orchestrator.createUserActivateAndReturnSession();

      const deadline = orchestrator.addDays(4);
      const response = await fetch(`${webserver.origin}/api/v1/reading-goals`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `session_id=${session.token}`,
        },
        body: JSON.stringify({
          title: "Confissões",
          total_pages: 100,
          deadline_date: deadline,
        }),
      });
      expect(response.status).toBe(201);

      const responseBody = await response.json();
      expect(uuidVersion(responseBody.id)).toBe(4);
      expect(responseBody).toEqual({
        id: responseBody.id,
        book_id: null,
        title: "Confissões",
        total_pages: 100,
        pages_read: 0,
        start_date: responseBody.start_date,
        deadline_date: deadline,
        status: "active",
        today: null,
        yesterday: null,
        is_overdue: false,
        created_at: responseBody.created_at,
        updated_at: responseBody.updated_at,
      });

      const listResponse = await fetch(
        `${webserver.origin}/api/v1/reading-goals`,
        { headers: { Cookie: `session_id=${session.token}` } },
      );
      const listBody = await listResponse.json();
      expect(listBody.streak).toBe(0);

      const createdGoal = listBody.goals.find(
        (goal) => goal.id === responseBody.id,
      );
      // 5 days total from today to deadline (inclusive): ceil(100 / 5) = 20
      expect(createdGoal.today.target_pages).toBe(20);
      expect(createdGoal.today.confirmed).toBe(false);
    });

    test("returns 400 when `total_pages` is not a positive integer", async () => {
      const { session } =
        await orchestrator.createUserActivateAndReturnSession();

      const response = await fetch(`${webserver.origin}/api/v1/reading-goals`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `session_id=${session.token}`,
        },
        body: JSON.stringify({
          title: "Livro inválido",
          total_pages: -5,
          deadline_date: orchestrator.addDays(10),
        }),
      });
      expect(response.status).toBe(400);
    });

    test("returns 400 when `deadline_date` is in the past", async () => {
      const { session } =
        await orchestrator.createUserActivateAndReturnSession();

      const response = await fetch(`${webserver.origin}/api/v1/reading-goals`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `session_id=${session.token}`,
        },
        body: JSON.stringify({
          title: "Livro atrasado",
          total_pages: 100,
          deadline_date: orchestrator.addDays(-1),
        }),
      });
      expect(response.status).toBe(400);
    });
  });
});
