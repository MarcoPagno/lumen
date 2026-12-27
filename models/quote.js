import database from "infra/database.js";
import localDate from "infra/date.js";
import { NotFoundError, ValidationError } from "infra/errors.js";
import uuid from "infra/uuid.js";

const MAX_CONTENT_LENGTH = 2000;
const MAX_ORIGIN_LENGTH = 300;
const COLUMNS = `id, content, author, source, created_at`;

// With few quotes, some days show none: a quote seen daily goes unnoticed.
const MIN_CYCLE_IN_DAYS = 7;
const CYCLE_START = "2026-01-01";

async function findAllByUser(userId) {
  const result = await database.query({
    text: `
      SELECT ${COLUMNS} FROM quotes
      WHERE user_id = $1
      ORDER BY quotes.created_at DESC;`,
    values: [userId],
  });
  return result.rows;
}

// Every quote takes its turn, one day each.
async function findForToday(userId) {
  const quotes = (await findAllByUser(userId)).reverse();
  return quotes[getTurn(quotes.length, localDate.getTodayDateOnly())] ?? null;
}

function getTurn(count, date) {
  return (
    localDate.diffInDays(CYCLE_START, date) % Math.max(count, MIN_CYCLE_IN_DAYS)
  );
}

async function create(userId, inputValues = {}) {
  const content =
    typeof inputValues.content === "string" ? inputValues.content.trim() : "";
  if (content.length < 3 || content.length > MAX_CONTENT_LENGTH) {
    throw new ValidationError({
      message: `Quote must have between 3 and ${MAX_CONTENT_LENGTH} characters`,
      action: "Choose a shorter excerpt",
    });
  }

  const result = await database.query({
    text: `
      INSERT INTO quotes (user_id, content, author, source)
      VALUES ($1, $2, $3, $4)
      RETURNING ${COLUMNS};`,
    values: [
      userId,
      content,
      cleanOrigin(inputValues.author),
      cleanOrigin(inputValues.source),
    ],
  });
  return result.rows[0];
}

function cleanOrigin(value) {
  if (typeof value !== "string") return null;
  return value.trim().slice(0, MAX_ORIGIN_LENGTH) || null;
}

async function remove(userId, quoteId) {
  const result = uuid.isValid(quoteId)
    ? await database.query({
        text: `DELETE FROM quotes WHERE id = $1 AND user_id = $2;`,
        values: [quoteId, userId],
      })
    : { rowCount: 0 };

  if (result.rowCount === 0) {
    throw new NotFoundError({
      message: "Quote not found",
      action: "Verify the provided quote ID and try again",
    });
  }
}

const quoteModel = { findAllByUser, findForToday, getTurn, create, remove };

export default quoteModel;
