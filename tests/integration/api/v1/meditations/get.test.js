import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
});

describe("GET /api/v1/meditations/[date]", () => {
  test("returns 400 for any day other than today", async () => {
    for (const date of [orchestrator.addDays(-1), "x"]) {
      const response = await fetch(
        `${webserver.origin}/api/v1/meditations/${date}`,
      );
      expect(response.status).toBe(400);
    }
  });
});
