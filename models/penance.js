import database from "infra/database.js";
import localDate from "infra/date.js";
import { ValidationError, NotFoundError } from "infra/errors.js";
import readingGoalModel from "models/reading-goal.js";
import routineModel from "models/routine.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STATUSES = ["pending", "done", "dismissed"];

const COLUMNS = `*, to_char(assigned_date, 'YYYY-MM-DD') AS assigned_date`;

// Spiritual penances in the Catholic tradition — not tied to a specific
// missed goal, picked at random so the consequence doesn't get stale.
const GENERIC_CATALOG = [
  {
    type: "terco",
    description: "Rezar um terço oferecendo pela sua perseverança.",
  },
  {
    type: "jejum_carne",
    description:
      "Abster-se de carne no próximo dia que não seja domingo nem solenidade.",
  },
  {
    type: "oracao_extra",
    description: "Fazer 15 minutos a mais de oração silenciosa.",
  },
  {
    type: "exame_consciencia",
    description: "Fazer um exame de consciência com calma antes de dormir.",
  },
  {
    type: "via_sacra",
    description:
      "Rezar uma Via-Sacra, meditando especialmente a perseverança de Cristo.",
  },
];

async function evaluateMissedGoalsForUser(userId) {
  await readingGoalModel.syncLogs(userId);

  const missedReadings = await findMissedReadings(userId);
  const missedCommitments = await routineModel.findMissedCommitments(userId);

  const candidates = [
    ...missedReadings.map((row) => {
      const missingPages = row.target_pages - row.pages_read;
      return {
        ...buildPenanceForMissedReading(row),
        reason: `"${row.title}": ${missingPages === 1 ? "faltou 1 página" : `faltaram ${missingPages} páginas`} em ${formatDate(row.missed_date)}.`,
        source: "reading_goal",
        sourceId: row.goal_id,
        date: row.missed_date,
      };
    }),
    ...missedCommitments.map((commitment) => ({
      ...pickFromCatalog(),
      reason: `"${commitment.title}" ficou para trás em ${formatDate(commitment.date)}.`,
      source: "routine_item",
      sourceId: commitment.item_id,
      date: commitment.date,
    })),
  ];

  const assigned = [];

  for (const candidate of candidates) {
    const result = await database.query({
      text: `
        INSERT INTO penances (user_id, type, description, reason, source, source_id, assigned_date)
        SELECT $1, $2, $3, $4, $5, $6, $7
        WHERE NOT EXISTS (
          SELECT 1 FROM penances
          WHERE source = $5 AND source_id = $6 AND assigned_date >= $7::date
        )
        ON CONFLICT (user_id, source, source_id, assigned_date) DO NOTHING
        RETURNING ${COLUMNS};`,
      values: [
        userId,
        candidate.type,
        candidate.description,
        candidate.reason,
        candidate.source,
        candidate.sourceId,
        candidate.date,
      ],
    });

    if (result.rowCount > 0) assigned.push(result.rows[0]);
  }

  return assigned;
}

// Only the latest missed day of each goal counts: coming back after two weeks
// away must not mean fourteen penances.
async function findMissedReadings(userId) {
  const result = await database.query({
    text: `
      SELECT DISTINCT ON (g.id)
        g.id AS goal_id,
        g.title,
        g.status,
        g.missed_day_policy,
        l.target_pages,
        l.pages_read,
        to_char(l.log_date, 'YYYY-MM-DD') AS missed_date
      FROM reading_goal_logs l
      JOIN reading_goals g ON g.id = l.goal_id
      WHERE
        g.user_id = $1
        AND g.status <> 'abandoned'
        AND l.log_date < $2::date
        AND l.target_pages > 0
        AND l.confirmed = false
        AND NOT EXISTS (
          SELECT 1 FROM routine_light_days d
          WHERE d.user_id = g.user_id AND d.light_date = l.log_date
        )
      ORDER BY g.id, l.log_date DESC;`,
    values: [userId, localDate.getTodayDateOnly()],
  });
  return result.rows;
}

function formatDate(dateOnlyString) {
  return dateOnlyString.split("-").reverse().join("/");
}

function pickFromCatalog(exceptType) {
  const options = GENERIC_CATALOG.filter((item) => item.type !== exceptType);
  return options[Math.floor(Math.random() * options.length)];
}

function buildPenanceForMissedReading(row) {
  const missingPages = Math.max(row.target_pages - row.pages_read, 1);

  // With `catch_up` the missed pages are already owed on the next day.
  const canAskForPages =
    row.status === "active" && row.missed_day_policy !== "catch_up";
  if (canAskForPages && Math.random() < 0.5) {
    const extraPages = Math.max(5, Math.round(missingPages / 2));
    return {
      type: "leitura_extra",
      description: `Ler ${extraPages} páginas de "${row.title}" além da meta do dia.`,
    };
  }

  return pickFromCatalog();
}

async function listByUser(userId, { status } = {}) {
  const result = await database.query({
    text: `
      SELECT *, to_char(assigned_date, 'YYYY-MM-DD') AS assigned_date
      FROM penances
      WHERE user_id = $1 AND ($2::text IS NULL OR status = $2)
      ORDER BY penances.assigned_date DESC, penances.created_at DESC
      LIMIT 200;`,
    values: [userId, status ?? null],
  });

  return result.rows;
}

async function update(penanceId, userId, inputValues = {}) {
  const status = inputValues.status ?? "done";
  if (!["done", "dismissed", "swap"].includes(status)) {
    throw new ValidationError({
      message: "Invalid penance status",
      action: "Use `done`, `dismissed` or `swap`",
    });
  }

  const penance = await findPending(penanceId, userId);
  const isSwap = status === "swap";
  const content = isSwap ? pickFromCatalog(penance.type) : penance;

  const result = await database.query({
    text: `
      UPDATE penances
      SET
        status = $2,
        type = $3,
        description = $4,
        completed_at = CASE WHEN $2 = 'done' THEN timezone('utc', now()) END,
        updated_at = timezone('utc', now())
      WHERE id = $1
      RETURNING ${COLUMNS};`,
    values: [
      penance.id,
      isSwap ? "pending" : status,
      content.type,
      content.description,
    ],
  });

  return result.rows[0];
}

async function findPending(penanceId, userId) {
  const result = UUID_REGEX.test(penanceId ?? "")
    ? await database.query({
        text: `
          SELECT ${COLUMNS} FROM penances
          WHERE id = $1 AND user_id = $2 AND status = 'pending';`,
        values: [penanceId, userId],
      })
    : { rowCount: 0 };

  if (result.rowCount === 0) {
    throw new NotFoundError({
      message: "Pending penance not found",
      action: "Verify the provided penance ID and try again",
    });
  }

  return result.rows[0];
}

function validateStatus(status) {
  if (status !== undefined && !STATUSES.includes(status)) {
    throw new ValidationError({
      message: "Invalid penance status filter",
      action: `Use one of: ${STATUSES.join(", ")}`,
    });
  }
}

const penanceModel = {
  evaluateMissedGoalsForUser,
  listByUser,
  update,
  validateStatus,
};

export default penanceModel;
