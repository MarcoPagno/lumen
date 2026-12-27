import database from "infra/database.js";
import localDate from "infra/date.js";
import { NotFoundError, ValidationError } from "infra/errors.js";
import uuid from "infra/uuid.js";

const MAX_OBJECTIONS = 10;
const MAX_TITLE_LENGTH = 200;
const MAX_TEXT_LENGTH = 20000;

const COLUMNS = `
  id,
  title,
  objections,
  contrary,
  answer,
  to_char(completed_date, 'YYYY-MM-DD') AS completed_date,
  created_at`;

async function findAllByUser(userId) {
  const result = await database.query({
    text: `
      SELECT ${COLUMNS} FROM disputations
      WHERE user_id = $1
      ORDER BY
        disputations.completed_date DESC NULLS FIRST,
        disputations.created_at DESC;`,
    values: [userId],
  });
  return result.rows;
}

async function findOne(userId, disputationId) {
  const result = uuid.isValid(disputationId)
    ? await database.query({
        text: `
          SELECT ${COLUMNS} FROM disputations
          WHERE id = $1 AND user_id = $2;`,
        values: [disputationId, userId],
      })
    : { rows: [] };

  if (result.rows.length === 0) {
    throw new NotFoundError({
      message: "Disputation not found",
      action: "Verify the provided disputation ID and try again",
    });
  }
  return result.rows[0];
}

async function create(userId, inputValues = {}) {
  const result = await database.query({
    text: `
      INSERT INTO disputations (user_id, title) VALUES ($1, $2)
      RETURNING ${COLUMNS};`,
    values: [userId, validateTitle(inputValues.title)],
  });
  return result.rows[0];
}

// A draft can be saved half done; only a finished one has to be complete, and
// it stays finished when edited afterwards.
async function update(userId, disputationId, inputValues = {}) {
  const current = await findOne(userId, disputationId);
  const disputation = {
    title: validateTitle(inputValues.title ?? current.title),
    objections: validateObjections(
      inputValues.objections ?? current.objections,
    ),
    contrary: validateText(inputValues.contrary ?? current.contrary),
    answer: validateText(inputValues.answer ?? current.answer),
  };
  const isFinished =
    inputValues.is_finished === true || current.completed_date !== null;
  if (isFinished) validateFinished(disputation);

  const result = await database.query({
    text: `
      UPDATE disputations
      SET
        title = $2,
        objections = $3,
        contrary = $4,
        answer = $5,
        completed_date = CASE WHEN $6 THEN COALESCE(completed_date, $7::date) END,
        updated_at = timezone('utc', now())
      WHERE id = $1
      RETURNING ${COLUMNS};`,
    values: [
      current.id,
      disputation.title,
      JSON.stringify(disputation.objections),
      disputation.contrary,
      disputation.answer,
      isFinished,
      localDate.getTodayDateOnly(),
    ],
  });
  return result.rows[0];
}

async function remove(userId, disputationId) {
  const disputation = await findOne(userId, disputationId);
  await database.query({
    text: `DELETE FROM disputations WHERE id = $1;`,
    values: [disputation.id],
  });
}

function validateTitle(title) {
  const text = typeof title === "string" ? title.trim() : "";
  if (text.length < 5 || text.length > MAX_TITLE_LENGTH) {
    throw new ValidationError({
      message: `Question must have between 5 and ${MAX_TITLE_LENGTH} characters`,
      action: "Write the question in one sentence",
    });
  }
  return text;
}

function validateText(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" || value.length > MAX_TEXT_LENGTH) {
    throw new ValidationError({
      message: `Text must have between 1 and ${MAX_TEXT_LENGTH} characters`,
      action: "Shorten the text",
    });
  }
  return value.trim() || null;
}

function validateObjections(objections) {
  if (!Array.isArray(objections) || objections.length > MAX_OBJECTIONS) {
    throw new ValidationError({
      message: `A disputation takes up to ${MAX_OBJECTIONS} objections`,
      action: "Keep only the strongest objections",
    });
  }
  return objections
    .map((objection) => ({
      text: validateText(objection?.text) ?? "",
      reply: validateText(objection?.reply) ?? "",
    }))
    .filter(({ text, reply }) => text || reply);
}

function validateFinished({ objections, answer }) {
  const isAnswered =
    objections.length > 0 &&
    objections.every(({ text, reply }) => text && reply);
  if (!answer || !isAnswered) {
    throw new ValidationError({
      message: "The disputation is incomplete",
      action: "Write your answer and reply to every objection",
    });
  }
}

const disputationModel = { findAllByUser, findOne, create, update, remove };

export default disputationModel;
