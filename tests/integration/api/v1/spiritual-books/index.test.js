import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";
import philosophyBooks from "models/philosophy-books.json";
import spiritualBooks from "models/spiritual-books.json";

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
    const books = await response.json();
    expect(books.map(({ slug, shelf }) => [slug, shelf])).toEqual([
      ...spiritualBooks.map(({ slug }) => [slug, "spiritual"]),
      ...philosophyBooks.map(({ slug }) => [slug, "philosophy"]),
    ]);
    expect(books.every(({ status }) => status === null)).toBe(true);
  });

  test("reads a philosophy book from start to undo", async () => {
    const send = (path, body) =>
      fetch(`${URL}/criton${path}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify(body),
      });
    expect((await send("", { status: "active" })).status).toBe(200);

    const response = await fetch(`${URL}/criton/passage`, { headers });
    const passage = await response.json();
    expect(passage).toMatchObject({
      number: 1,
      total: 7,
      book: { title: "Críton", shelf: "philosophy", language: "pt" },
      source_name: "Wikisource (CC BY-SA)",
    });
    expect(passage.sections[0].paragraphs[1]).toMatch(/^Sócrates: Por que/);
    expect((await send("/passage", { number: 1, is_read: true })).status).toBe(
      200,
    );

    const routine = await fetch(`${webserver.origin}/api/v1/routine`, {
      headers,
    });
    const { items } = await routine.json();
    const sources = items.map((item) => item.auto_source);
    expect(sources).not.toContain("spiritual_book");
    expect(
      items.find((item) => item.auto_source === "philosophy_book"),
    ).toMatchObject({ is_done: true, link: "/estudos/obras" });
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
