import database from "infra/database.js";
import localDate from "infra/date.js";
import { ValidationError, NotFoundError } from "infra/errors.js";
import bookModel from "models/book.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_TOTAL_PAGES = 100000;

const GOAL_COLUMNS = `
  *,
  to_char(start_date, 'YYYY-MM-DD') AS start_date,
  to_char(deadline_date, 'YYYY-MM-DD') AS deadline_date`;

const LOG_COLUMNS = `*, to_char(log_date, 'YYYY-MM-DD') AS log_date`;

async function create(userId, inputValues) {
  validateTitle(inputValues.title);
  validateTotalPages(inputValues.total_pages);
  validateDeadline(inputValues.deadline_date);
  const bookId = inputValues.book_id
    ? (await bookModel.findById(inputValues.book_id, userId)).id
    : null;

  const result = await database.query({
    text: `
      INSERT INTO reading_goals (user_id, book_id, title, total_pages, start_date, deadline_date)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING ${GOAL_COLUMNS};`,
    values: [
      userId,
      bookId,
      inputValues.title.trim(),
      inputValues.total_pages,
      localDate.getTodayDateOnly(),
      inputValues.deadline_date,
    ],
  });

  return result.rows[0];
}

// Quota for one day: what is left divided by the days left, counting that day.
// After the deadline there is no quota until the user picks a new date.
function calculateTarget({ totalPages, pagesRead, deadlineDate, date }) {
  const remainingPages = totalPages - pagesRead;
  const remainingDays = localDate.diffInDays(date, deadlineDate) + 1;

  if (remainingPages <= 0 || remainingDays <= 0) return 0;
  return Math.ceil(remainingPages / remainingDays);
}

// Creates the logs of every day since the last one, including days on which
// the app was never opened. Pages read can't have changed in the gap, so the
// quota of each missing day is still computable afterwards.
async function syncLogs(userId) {
  await database.query({
    text: `
      INSERT INTO reading_goal_logs (goal_id, log_date, target_pages)
      SELECT
        goal.id,
        goal.first_day + n,
        CEIL(
          GREATEST(goal.total_pages - goal.pages_read, 0)::decimal
          / (goal.deadline_date - (goal.first_day + n) + 1)
        )::integer
      FROM (
        SELECT g.*, COALESCE(MAX(l.log_date) + 1, g.start_date) AS first_day
        FROM reading_goals g
        LEFT JOIN reading_goal_logs l ON l.goal_id = g.id
        WHERE g.user_id = $1 AND g.status = 'active'
        GROUP BY g.id
      ) goal
      CROSS JOIN LATERAL generate_series(
        0, LEAST($2::date, goal.deadline_date) - goal.first_day
      ) AS n
      ON CONFLICT (goal_id, log_date) DO NOTHING;`,
    values: [userId, localDate.getTodayDateOnly()],
  });
}

// Active goals plus the ones finished today, which stay visible so that the
// day's reading can still be corrected.
async function findActiveByUser(userId) {
  await syncLogs(userId);

  const today = localDate.getTodayDateOnly();

  const result = await database.query({
    text: `
      SELECT
        g.*,
        to_char(g.start_date, 'YYYY-MM-DD') AS start_date,
        to_char(g.deadline_date, 'YYYY-MM-DD') AS deadline_date,
        l.id AS today_log_id,
        l.target_pages AS today_target_pages,
        l.pages_read AS today_pages_read,
        l.confirmed AS today_confirmed,
        y.target_pages AS yesterday_target_pages,
        y.pages_read AS yesterday_pages_read,
        y.confirmed AS yesterday_confirmed
      FROM reading_goals g
      LEFT JOIN reading_goal_logs l ON l.goal_id = g.id AND l.log_date = $2::date
      LEFT JOIN reading_goal_logs y ON y.goal_id = g.id AND y.log_date = $2::date - 1
      WHERE
        g.user_id = $1
        AND (g.status = 'active' OR (g.status = 'completed' AND l.pages_read > 0))
      ORDER BY g.deadline_date < $2::date, g.deadline_date ASC, g.created_at ASC;`,
    values: [userId, today],
  });

  return result.rows.map((goal) => ({
    ...goal,
    is_overdue: goal.status === "active" && goal.deadline_date < today,
  }));
}

async function getOrCreateLogForDate(goalId, dateOnlyString) {
  return await upsertLog(database, await findGoal(goalId), dateOnlyString);
}

async function findGoal(goalId) {
  const result = await database.query({
    text: `SELECT ${GOAL_COLUMNS} FROM reading_goals WHERE id = $1;`,
    values: [goalId],
  });
  return result.rows[0];
}

async function upsertLog(connection, goal, dateOnlyString) {
  const target = calculateTarget({
    totalPages: goal.total_pages,
    pagesRead: goal.pages_read,
    deadlineDate: goal.deadline_date,
    date: dateOnlyString,
  });

  await connection.query({
    text: `
      INSERT INTO reading_goal_logs (goal_id, log_date, target_pages)
      VALUES ($1, $2, $3)
      ON CONFLICT (goal_id, log_date) DO NOTHING;`,
    values: [goal.id, dateOnlyString, target],
  });

  return await findLog(connection, goal.id, dateOnlyString);
}

async function findLog(connection, goalId, dateOnlyString) {
  const result = await connection.query({
    text: `
      SELECT ${LOG_COLUMNS} FROM reading_goal_logs
      WHERE goal_id = $1 AND log_date = $2;`,
    values: [goalId, dateOnlyString],
  });
  return result.rows[0];
}

async function saveLog(connection, log) {
  const result = await connection.query({
    text: `
      UPDATE reading_goal_logs
      SET
        target_pages = $2,
        pages_read = $3,
        confirmed = $4,
        confirmed_at = CASE
          WHEN $4 THEN COALESCE(confirmed_at, timezone('utc', now()))
        END,
        updated_at = timezone('utc', now())
      WHERE id = $1
      RETURNING ${LOG_COLUMNS};`,
    values: [log.id, log.target_pages, log.pages_read, isLogConfirmed(log)],
  });
  return result.rows[0];
}

function isLogConfirmed(log) {
  return log.pages_read >= log.target_pages;
}

// Locks the goal row so that two submissions can't both start from the same
// `pages_read` and lose one of the updates.
async function withLockedGoal(goalId, userId, callback) {
  if (!UUID_REGEX.test(goalId ?? "")) throw goalNotFoundError();

  const client = await database.getNewClient();

  try {
    await client.query("BEGIN");

    const result = await client.query({
      text: `
        SELECT ${GOAL_COLUMNS} FROM reading_goals
        WHERE id = $1 AND user_id = $2
        FOR UPDATE;`,
      values: [goalId, userId],
    });
    if (result.rowCount === 0) throw goalNotFoundError();

    const output = await callback(client, result.rows[0]);
    await client.query("COMMIT");
    return output;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

// `pagesRead` is the total of that day, not an increment. Yesterday can still
// be logged, for those who read at night and forgot to register it.
async function logProgress(goalId, userId, pagesRead, logDate) {
  const today = localDate.getTodayDateOnly();
  const yesterday = localDate.addDays(today, -1);
  const date = logDate ?? today;

  validatePagesRead(pagesRead);
  validateLogDate(date, [today, yesterday]);

  await syncLogs(userId);

  return await withLockedGoal(goalId, userId, async (client, goal) => {
    const currentLog = await findLog(client, goal.id, date);

    // A finished goal still accepts corrections, in case of a typo.
    const isCorrection =
      goal.status === "completed" && currentLog?.pages_read > 0;
    if (goal.status !== "active" && !isCorrection) {
      throw new ValidationError({
        message: "This reading goal is no longer active",
        action: "Create a new reading goal to keep logging progress",
      });
    }

    if (!currentLog && date === yesterday) {
      throw new ValidationError({
        message: "This goal had no quota yesterday",
        action: "Log the pages you read today instead",
      });
    }

    const log = currentLog ?? (await upsertLog(client, goal, date));
    const totalPagesRead = goal.pages_read - log.pages_read + pagesRead;

    if (totalPagesRead > goal.total_pages) {
      throw new ValidationError({
        message: `Only ${goal.total_pages - goal.pages_read + log.pages_read} pages are left in this goal`,
        action: "Check the number of pages you read",
      });
    }

    const updatedLog = await saveLog(client, { ...log, pages_read: pagesRead });

    const updatedGoal = await saveGoal(client, {
      ...goal,
      pages_read: totalPagesRead,
      status: totalPagesRead >= goal.total_pages ? "completed" : "active",
    });

    if (date === yesterday) {
      await recalculateLog(client, updatedGoal, today);
      if (updatedLog.confirmed) {
        await client.query({
          text: `
            DELETE FROM penances
            WHERE
              user_id = $1
              AND source = 'reading_goal'
              AND source_id = $2
              AND assigned_date = $3
              AND status = 'pending';`,
          values: [userId, goal.id, date],
        });
      }
    }

    return { goal: updatedGoal, log: updatedLog };
  });
}

async function update(goalId, userId, inputValues) {
  if ("status" in inputValues && inputValues.status !== "abandoned") {
    throw new ValidationError({
      message: "Invalid reading goal status",
      action: "Use `abandoned` to give up on a goal",
    });
  }
  if ("deadline_date" in inputValues) {
    validateDeadline(inputValues.deadline_date);
  }

  const today = localDate.getTodayDateOnly();
  await syncLogs(userId);

  return await withLockedGoal(goalId, userId, async (client, goal) => {
    if (goal.status !== "active") {
      throw new ValidationError({
        message: "This reading goal is no longer active",
        action: "Create a new reading goal",
      });
    }

    const updatedGoal = await saveGoal(client, {
      ...goal,
      deadline_date: inputValues.deadline_date ?? goal.deadline_date,
      status: inputValues.status ?? goal.status,
    });

    if (updatedGoal.status === "abandoned") {
      // Nothing is owed for the day on which the goal was dropped.
      await client.query({
        text: `
          DELETE FROM reading_goal_logs
          WHERE goal_id = $1 AND log_date = $2 AND confirmed = false;`,
        values: [goal.id, today],
      });
    } else {
      // Creating today's log here also keeps `syncLogs` from charging the days
      // between the old deadline and today.
      await upsertLog(client, updatedGoal, today);
      await recalculateLog(client, updatedGoal, today);
    }

    return updatedGoal;
  });
}

async function saveGoal(connection, goal) {
  const result = await connection.query({
    text: `
      UPDATE reading_goals
      SET
        pages_read = $2,
        status = $3,
        deadline_date = $4,
        updated_at = timezone('utc', now())
      WHERE id = $1
      RETURNING ${GOAL_COLUMNS};`,
    values: [goal.id, goal.pages_read, goal.status, goal.deadline_date],
  });
  return result.rows[0];
}

async function recalculateLog(connection, goal, date) {
  const log = await findLog(connection, goal.id, date);
  if (!log) return;

  await saveLog(connection, {
    ...log,
    target_pages: calculateTarget({
      totalPages: goal.total_pages,
      pagesRead: goal.pages_read - log.pages_read,
      deadlineDate: goal.deadline_date,
      date,
    }),
  });
}

// Days in a row on which every quota was met. Today only adds to the streak,
// it never breaks it, because the day isn't over. Light days and days without
// any goal are skipped: nothing was owed.
async function getStreak(userId) {
  const today = localDate.getTodayDateOnly();

  const result = await database.query({
    text: `
      SELECT
        to_char(l.log_date, 'YYYY-MM-DD') AS day,
        bool_and(l.confirmed OR l.target_pages = 0) AS all_confirmed,
        EXISTS (
          SELECT 1 FROM routine_light_days d
          WHERE d.user_id = $1 AND d.light_date = l.log_date
        ) AS is_light_day
      FROM reading_goal_logs l
      JOIN reading_goals g ON g.id = l.goal_id
      WHERE g.user_id = $1 AND l.log_date <= $2::date
      GROUP BY l.log_date
      ORDER BY l.log_date DESC;`,
    values: [userId, today],
  });

  let streak = 0;
  for (const row of result.rows) {
    if (row.all_confirmed) streak++;
    else if (row.day !== today && !row.is_light_day) break;
  }

  return streak;
}

function goalNotFoundError() {
  return new NotFoundError({
    message: "Reading goal not found",
    action: "Verify the provided reading goal ID and try again",
  });
}

function validateTitle(title) {
  if (!title || typeof title !== "string" || title.trim().length < 2) {
    throw new ValidationError({
      message: "Title must have at least 2 characters",
      action: "Provide a valid title for the reading goal",
    });
  }
}

function validateTotalPages(totalPages) {
  if (
    !Number.isInteger(totalPages) ||
    totalPages < 1 ||
    totalPages > MAX_TOTAL_PAGES
  ) {
    throw new ValidationError({
      message: `Total pages must be an integer between 1 and ${MAX_TOTAL_PAGES}`,
      action: "Provide the total number of pages of the book",
    });
  }
}

function validateDeadline(deadlineDate) {
  if (!localDate.isValidDateOnly(deadlineDate)) {
    throw new ValidationError({
      message: "Deadline must be a valid date (YYYY-MM-DD)",
      action: "Inform until when you want to finish the book",
    });
  }

  if (deadlineDate < localDate.getTodayDateOnly()) {
    throw new ValidationError({
      message: "Deadline cannot be in the past",
      action: "Choose a deadline date from today onwards",
    });
  }
}

function validateLogDate(date, allowedDates) {
  if (!allowedDates.includes(date)) {
    throw new ValidationError({
      message: "Progress can only be logged for today or yesterday",
      action: "Choose today or yesterday",
    });
  }
}

function validatePagesRead(pagesRead) {
  if (!Number.isInteger(pagesRead) || pagesRead < 0) {
    throw new ValidationError({
      message: "Pages read must be a non-negative integer",
      action: "Inform how many pages you read",
    });
  }
}

const readingGoalModel = {
  create,
  update,
  calculateTarget,
  syncLogs,
  findActiveByUser,
  getOrCreateLogForDate,
  logProgress,
  getStreak,
};

export default readingGoalModel;
