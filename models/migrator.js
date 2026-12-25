import { runner } from "node-pg-migrate";
import { resolve } from "node:path";
import database from "infra/database.js";
import { ServiceError } from "infra/errors.js";

const LOCK_ID = 7241865325823965;

// The runner's own lock belongs to a session. Behind a connection pooler the
// session outlives the request, and the lock can stay held forever.
const defaultMigrationOptions = {
  databaseUrl: process.env.DATABASE_URL,
  dryRun: true,
  noLock: true,
  dir: resolve(process.cwd(), "infra", "migrations"),
  direction: "up",
  log: () => {},
  migrationsTable: "pgmigrations",
};

async function listPendingMigrations() {
  return await runMigrations({ dryRun: true });
}

async function runPendingMigrations() {
  return await withLock(() => runMigrations({ dryRun: false }));
}

async function runMigrations(options) {
  let dbClient;

  try {
    dbClient = await database.getNewClient();
    return await runner({ ...defaultMigrationOptions, ...options, dbClient });
  } finally {
    await dbClient?.end();
  }
}

// This lock belongs to a transaction, so it always ends with it.
async function withLock(callback) {
  let lockClient;

  try {
    lockClient = await database.getNewClient();
    await lockClient.query("BEGIN;");
    const result = await lockClient.query({
      text: "SELECT pg_try_advisory_xact_lock($1) AS is_locked;",
      values: [LOCK_ID],
    });
    if (!result.rows[0].is_locked) {
      throw new ServiceError({
        message: "Another migration is already running",
        action: "Wait for it to finish and try again",
      });
    }

    const migrations = await callback();
    await lockClient.query("COMMIT;");
    return migrations;
  } finally {
    // Closing the connection rolls back a transaction left open.
    await lockClient?.end();
  }
}

const migrator = {
  listPendingMigrations,
  runPendingMigrations,
};

export default migrator;
