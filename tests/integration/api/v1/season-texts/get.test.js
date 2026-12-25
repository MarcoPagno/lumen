import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

describe("GET /api/v1/season-texts/[slug]", () => {
  test("requires login and an existing text", async () => {
    const url = `${webserver.origin}/api/v1/season-texts/nada`;
    expect((await fetch(url)).status).toBe(403);

    const { session } = await orchestrator.createUserActivateAndReturnSession();
    const response = await fetch(url, {
      headers: { Cookie: `session_id=${session.token}` },
    });
    expect(response.status).toBe(404);
  });
});
