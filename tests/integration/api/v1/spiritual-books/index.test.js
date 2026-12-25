import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";
import catalogue from "models/spiritual-books.json";

const URL = `${webserver.origin}/api/v1/spiritual-books`;
let headers;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
  const { session } = await orchestrator.createUserActivateAndReturnSession();
  headers = {
    "Content-Type": "application/json",
    Cookie: `session_id=${session.token}`,
  };
});

describe("/api/v1/spiritual-books", () => {
  test("anonymous user receives 403", async () => {
    expect((await fetch(URL)).status).toBe(403);
    expect((await fetch(`${URL}/didaque/passage`)).status).toBe(403);
    expect((await fetch(`${URL}/didaque`, { method: "PATCH" })).status).toBe(
      403,
    );
  });

  test("lists the books, none started", async () => {
    const response = await fetch(URL, { headers });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(
      catalogue.map((book) => ({
        ...book,
        status: null,
        passages_read: 0,
        total_passages: null,
        last_read_date: null,
      })),
    );
  });

  test.each([
    ["an unknown book", "nao-existe", { status: "active" }, 404],
    ["a book that was not started", "didaque", { status: "paused" }, 404],
    ["an invalid status", "didaque", { status: "toString" }, 400],
  ])("rejects %s", async (_, slug, body, status) => {
    const response = await fetch(`${URL}/${slug}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify(body),
    });
    expect(response.status).toBe(status);
  });

  test("has no passage before the book is started", async () => {
    const response = await fetch(`${URL}/didaque/passage`, { headers });
    expect(response.status).toBe(404);
  });
});
