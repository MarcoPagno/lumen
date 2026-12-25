import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";
import readingGoalModel from "models/reading-goal.js";
import penanceModel from "models/penance.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

async function createPendingPenanceForUser(userId) {
  const goal = await readingGoalModel.create(userId, {
    title: "Livro com penitência",
    total_pages: 100,
    deadline_date: orchestrator.addDays(10),
  });
  await readingGoalModel.getOrCreateLogForDate(
    goal.id,
    orchestrator.addDays(-1),
  );

  const [penance] = await penanceModel.evaluateMissedGoalsForUser(userId);
  return penance;
}

describe("PATCH /api/v1/penances/[penance_id]", () => {
  describe("Anonymous user", () => {
    test("receives 403", async () => {
      const response = await fetch(
        `${webserver.origin}/api/v1/penances/00000000-0000-4000-8000-000000000000`,
        { method: "PATCH" },
      );
      expect(response.status).toBe(403);
    });
  });

  describe("Authenticated user", () => {
    test("marks a pending penance as done", async () => {
      const { user, session } =
        await orchestrator.createUserActivateAndReturnSession();
      const penance = await createPendingPenanceForUser(user.id);

      const response = await fetch(
        `${webserver.origin}/api/v1/penances/${penance.id}`,
        {
          method: "PATCH",
          headers: { Cookie: `session_id=${session.token}` },
        },
      );
      expect(response.status).toBe(200);

      const responseBody = await response.json();
      expect(responseBody.status).toBe("done");
      expect(responseBody.completed_at).not.toBeNull();
    });

    test("returns 404 when completing an already-done penance", async () => {
      const { user, session } =
        await orchestrator.createUserActivateAndReturnSession();
      const penance = await createPendingPenanceForUser(user.id);

      await fetch(`${webserver.origin}/api/v1/penances/${penance.id}`, {
        method: "PATCH",
        headers: { Cookie: `session_id=${session.token}` },
      });

      const response = await fetch(
        `${webserver.origin}/api/v1/penances/${penance.id}`,
        {
          method: "PATCH",
          headers: { Cookie: `session_id=${session.token}` },
        },
      );
      expect(response.status).toBe(404);
    });

    test("returns 404 when completing another user's penance", async () => {
      const { user: owner } =
        await orchestrator.createUserActivateAndReturnSession();
      const { session: otherSession } =
        await orchestrator.createUserActivateAndReturnSession();
      const penance = await createPendingPenanceForUser(owner.id);

      const response = await fetch(
        `${webserver.origin}/api/v1/penances/${penance.id}`,
        {
          method: "PATCH",
          headers: { Cookie: `session_id=${otherSession.token}` },
        },
      );
      expect(response.status).toBe(404);
    });
  });
});
