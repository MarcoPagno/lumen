import orchestrator from "tests/orchestrator.js";
import database from "infra/database.js";
import pocketterco from "infra/sources/pocketterco.js";
import routineModel from "models/routine.js";
import spiritualBookModel from "models/spiritual-book.js";

const SLUG = "didaque";
const text = Array(300).fill("palavra").join(" ");

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
  // The text comes from another site: tests must not depend on it.
  jest.spyOn(pocketterco, "fetchChapters").mockResolvedValue(
    ["Um", "Dois", "Três"].map((title) => ({
      part_title: null,
      title,
      paragraphs: [text],
    })),
  );
});

afterAll(() => jest.restoreAllMocks());

async function createReader() {
  const { user } = await orchestrator.createUserActivateAndReturnSession();
  await spiritualBookModel.start(user.id, SLUG);
  return user.id;
}

const read = (userId, number, is_read = true) =>
  spiritualBookModel.setRead(userId, SLUG, { number, is_read });

const pretendItWasYesterday = () =>
  database.query("UPDATE spiritual_reading_logs SET log_date = log_date - 1;");

async function findRoutineItem(userId) {
  const { items } = await routineModel.getDay(userId);
  return items.find((item) => item.auto_source === "spiritual_book");
}

describe("Spiritual reading", () => {
  test("keeps today's passage today and brings the next one tomorrow", async () => {
    const userId = await createReader();
    const first = await spiritualBookModel.getPassage(userId, SLUG);
    expect(first).toMatchObject({ number: 1, total: 3, is_read: false });

    await read(userId, 1);
    expect(await spiritualBookModel.getPassage(userId, SLUG)).toMatchObject({
      number: 1,
      is_read: true,
      can_undo: true,
    });

    await pretendItWasYesterday();
    expect(await spiritualBookModel.getPassage(userId, SLUG)).toMatchObject({
      number: 2,
      is_read: false,
    });
  });

  test("enters the routine and ticks itself", async () => {
    const userId = await createReader();
    expect(await findRoutineItem(userId)).toMatchObject({ is_done: false });

    await read(userId, 1);
    expect(await findRoutineItem(userId)).toMatchObject({ is_done: true });

    await read(userId, 1, false);
    expect(await findRoutineItem(userId)).toMatchObject({ is_done: false });
  });

  test("reads only in order, and undoes only today's last passage", async () => {
    const userId = await createReader();
    await expect(read(userId, 2)).rejects.toThrow("can't be changed");
    await expect(
      spiritualBookModel.getPassage(userId, SLUG, 2),
    ).rejects.toThrow("can't be read yet");

    await read(userId, 1);
    await read(userId, 1);
    await read(userId, 2);
    await expect(read(userId, 1, false)).rejects.toThrow("can't be changed");

    await pretendItWasYesterday();
    await expect(read(userId, 2, false)).rejects.toThrow("can't be changed");
  });

  test("goes on from the same page after a pause", async () => {
    const userId = await createReader();
    await read(userId, 1);
    expect(await spiritualBookModel.pause(userId, SLUG)).toMatchObject({
      status: "paused",
      passages_read: 1,
    });
    expect(await spiritualBookModel.start(userId, SLUG)).toMatchObject({
      status: "active",
      passages_read: 1,
    });
  });

  test("ends the book, and can start it over on the same day", async () => {
    const userId = await createReader();
    await read(userId, 1);
    await read(userId, 2);
    expect(await read(userId, 3)).toMatchObject({
      status: "completed",
      passages_read: 3,
    });
    await expect(read(userId, 4)).rejects.toThrow("can't be changed");

    expect(await spiritualBookModel.start(userId, SLUG)).toMatchObject({
      status: "active",
      passages_read: 0,
    });
    expect(await read(userId, 1)).toMatchObject({ passages_read: 1 });
  });
});
