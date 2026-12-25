import orchestrator from "tests/orchestrator.js";
import database from "infra/database.js";
import migrator from "models/migrator.js";

const LIBRARY_LOCK_ID = "7241865325823964";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
});

beforeEach(async () => {
  await orchestrator.clearDatabase();
});

describe("Migrator", () => {
  test("works when a pooled session still holds the library's lock", async () => {
    const stuckSession = await database.getNewClient();
    try {
      const { rows } = await stuckSession.query(
        `SELECT pg_try_advisory_lock(${LIBRARY_LOCK_ID}) AS held;`,
      );
      expect(rows[0].held).toBe(true);

      const pending = await migrator.listPendingMigrations();
      expect(pending.length).toBeGreaterThan(0);
      expect(await migrator.runPendingMigrations()).toHaveLength(
        pending.length,
      );
      expect(await migrator.listPendingMigrations()).toEqual([]);
    } finally {
      await stuckSession.end();
    }
  });

  test("never runs twice at the same time, and frees the lock at the end", async () => {
    const results = await Promise.allSettled([
      migrator.runPendingMigrations(),
      migrator.runPendingMigrations(),
    ]);
    const failed = results.filter(({ status }) => status === "rejected");
    expect(failed).toHaveLength(1);
    expect(failed[0].reason.message).toBe(
      "Another migration is already running",
    );

    expect(await migrator.runPendingMigrations()).toEqual([]);
  });
});
