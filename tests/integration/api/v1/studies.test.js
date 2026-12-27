import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";
import reviewModel from "models/review.js";
import topicModel from "models/topic.js";

const API = `${webserver.origin}/api/v1`;
let user;
let headers;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
  const created = await orchestrator.createUserActivateAndReturnSession();
  user = created.user;
  headers = {
    "Content-Type": "application/json",
    Cookie: `session_id=${created.session.token}`,
  };
});

async function send(method, path, body) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

describe("Studies API", () => {
  test.each(["/questions", "/disputations", "/quotes", "/quotes/today"])(
    "anonymous user receives 403 from %s",
    async (path) => {
      expect((await fetch(`${API}${path}`)).status).toBe(403);
    },
  );

  test("a question goes from chosen to answered and put aside", async () => {
    const created = await send("POST", "/questions", { slug: "verdade" });
    expect(created.status).toBe(201);
    const path = `/questions/${created.body.id}`;

    const answered = await send("POST", `${path}/answers`, { content: "É." });
    expect(answered.status).toBe(200);
    expect(answered.body.answers).toHaveLength(1);
    expect(
      (await send("PATCH", `${path}/answers`, { reflection: "Nada." })).status,
    ).toBe(200);
    expect((await send("DELETE", path)).status).toBe(204);
    expect((await send("GET", path)).status).toBe(404);
  });

  test("a disputation is created, saved and removed", async () => {
    const created = await send("POST", "/disputations", {
      title: "Se a virtude pode ser ensinada",
    });
    expect(created.status).toBe(201);
    const path = `/disputations/${created.body.id}`;

    expect((await send("PATCH", path, { answer: "Sim." })).body.answer).toBe(
      "Sim.",
    );
    expect((await send("PATCH", path, { is_finished: true })).status).toBe(400);
    expect((await send("DELETE", path)).status).toBe(204);
    expect((await send("GET", "/disputations")).body).toEqual([]);
  });

  test("a quote is kept and removed", async () => {
    const { body: quote } = await send("POST", "/quotes", { content: "Ser." });
    expect((await send("GET", "/quotes")).body).toHaveLength(1);
    expect((await send("DELETE", `/quotes/${quote.id}`)).status).toBe(204);
    expect((await send("GET", "/quotes/today")).body).toBeNull();
  });

  test("topics show the next review, and the explanations only at the end", async () => {
    const topic = await orchestrator.createTopic(user, {
      title: "Lei natural",
    });
    const { body: topics } = await send("GET", "/topics");
    expect(topics[0].next_review_date).toBe(
      reviewModel.addDays(topic.studied_at, 1),
    );

    const path = `/topics/${topic.id}/reviews`;
    expect((await send("GET", path)).status).toBe(400);
    await topicModel.markCompleted(topic.id);
    const finished = await send("GET", path);
    expect(finished.status).toBe(200);
    expect(finished.body.reviews).toHaveLength(1);
  });
});
