import database from "infra/database.js";
import localDate from "infra/date.js";
import { NotFoundError, ValidationError } from "infra/errors.js";
import uuid from "infra/uuid.js";
import suggestions from "models/great-questions.json";
import themes from "models/reading-themes.json";

// Months until the question comes back, after each answer.
const INTERVALS_IN_MONTHS = [3, 6, 12];
const MAX_TITLE_LENGTH = 200;
const MAX_CONTENT_LENGTH = 20000;

const SELECT = `
  SELECT
    q.id,
    q.slug,
    q.title,
    q.themes,
    to_char(q.next_answer_date, 'YYYY-MM-DD') AS next_answer_date,
    ARRAY(
      SELECT to_char(a.answer_date, 'YYYY-MM-DD')
      FROM question_answers a
      WHERE a.question_id = q.id
      ORDER BY a.answer_date
    ) AS answer_dates
  FROM questions q`;

async function findAllByUser(userId) {
  const result = await database.query({
    text: `${SELECT}
      WHERE q.user_id = $1 AND q.archived_at IS NULL
      ORDER BY q.next_answer_date, q.created_at;`,
    values: [userId],
  });
  const chosen = result.rows.map((row) => row.slug);

  return {
    questions: result.rows.map(addIsDue),
    suggestions: suggestions.filter(({ slug }) => !chosen.includes(slug)),
  };
}

function addIsDue(question) {
  return {
    ...question,
    is_due: question.next_answer_date <= localDate.getTodayDateOnly(),
  };
}

// The earlier answers are only revealed on a day on which a new one was
// written: seeing them first would shape it.
async function findOne(userId, questionId) {
  const question = await findQuestion(userId, questionId);
  const isAnsweredToday =
    question.answer_dates.at(-1) === localDate.getTodayDateOnly();

  return {
    ...addIsDue(question),
    is_answered_today: isAnsweredToday,
    answers: isAnsweredToday ? await findAnswers(question.id) : [],
  };
}

async function findQuestion(userId, questionId) {
  const result = uuid.isValid(questionId)
    ? await database.query({
        text: `${SELECT}
          WHERE q.id = $1 AND q.user_id = $2 AND q.archived_at IS NULL;`,
        values: [questionId, userId],
      })
    : { rows: [] };

  if (result.rows.length === 0) {
    throw new NotFoundError({
      message: "Question not found",
      action: "Verify the provided question ID and try again",
    });
  }
  return result.rows[0];
}

async function findAnswers(questionId) {
  const result = await database.query({
    text: `
      SELECT
        id,
        to_char(answer_date, 'YYYY-MM-DD') AS answer_date,
        content,
        reflection
      FROM question_answers
      WHERE question_id = $1
      ORDER BY question_answers.answer_date DESC;`,
    values: [questionId],
  });
  return result.rows;
}

// Taking back a question that was put aside keeps its answers.
async function create(userId, inputValues = {}) {
  const question = inputValues.slug
    ? findSuggestion(inputValues.slug)
    : buildOwnQuestion(inputValues);

  const result = await database.query({
    text: `
      INSERT INTO questions (user_id, slug, title, themes, next_answer_date)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (user_id, slug) DO UPDATE SET
        archived_at = NULL,
        updated_at = timezone('utc', now())
      RETURNING id;`,
    values: [
      userId,
      question.slug ?? null,
      question.title,
      question.themes,
      localDate.getTodayDateOnly(),
    ],
  });
  return await findOne(userId, result.rows[0].id);
}

function findSuggestion(slug) {
  const suggestion = suggestions.find((question) => question.slug === slug);
  if (!suggestion) {
    throw new ValidationError({
      message: "Unknown question",
      action: "Choose one of the suggested questions",
    });
  }
  return suggestion;
}

function buildOwnQuestion({ title, themes: chosenThemes = [] }) {
  const text = typeof title === "string" ? title.trim() : "";
  if (text.length < 5 || text.length > MAX_TITLE_LENGTH) {
    throw new ValidationError({
      message: `Question must have between 5 and ${MAX_TITLE_LENGTH} characters`,
      action: "Write the question in one sentence",
    });
  }
  const isKnown = (slug) => themes.some((theme) => theme.slug === slug);
  if (!Array.isArray(chosenThemes) || !chosenThemes.every(isKnown)) {
    throw new ValidationError({
      message: "Unknown theme",
      action: "Choose from the available themes",
    });
  }
  return { title: text, themes: chosenThemes };
}

// Writing again on the same day replaces that day's answer.
async function answer(userId, questionId, inputValues = {}) {
  const content = validateText(inputValues.content);
  const question = await findQuestion(userId, questionId);
  const today = localDate.getTodayDateOnly();

  await database.query({
    text: `
      INSERT INTO question_answers (question_id, answer_date, content)
      VALUES ($1, $2, $3)
      ON CONFLICT (question_id, answer_date) DO UPDATE SET
        content = EXCLUDED.content,
        updated_at = timezone('utc', now());`,
    values: [question.id, today, content],
  });

  const answerCount = new Set([...question.answer_dates, today]).size;
  const interval =
    INTERVALS_IN_MONTHS[Math.min(answerCount, INTERVALS_IN_MONTHS.length) - 1];
  await database.query({
    text: `
      UPDATE questions
      SET
        next_answer_date = $2::date + make_interval(months => $3),
        updated_at = timezone('utc', now())
      WHERE id = $1;`,
    values: [question.id, today, interval],
  });

  return await findOne(userId, question.id);
}

// What changed since the earlier answers, once they can be compared.
async function reflect(userId, questionId, inputValues = {}) {
  const reflection = validateText(inputValues.reflection);
  const question = await findQuestion(userId, questionId);

  const result = await database.query({
    text: `
      UPDATE question_answers
      SET reflection = $3, updated_at = timezone('utc', now())
      WHERE question_id = $1 AND answer_date = $2;`,
    values: [question.id, localDate.getTodayDateOnly(), reflection],
  });
  if (result.rowCount === 0) {
    throw new ValidationError({
      message: "Answer the question before comparing",
      action: "Write today's answer first",
    });
  }

  return await findOne(userId, question.id);
}

function validateText(value) {
  const text = typeof value === "string" ? value.trim() : "";
  if (text.length < 1 || text.length > MAX_CONTENT_LENGTH) {
    throw new ValidationError({
      message: `Text must have between 1 and ${MAX_CONTENT_LENGTH} characters`,
      action: "Write something before saving",
    });
  }
  return text;
}

async function archive(userId, questionId) {
  const question = await findQuestion(userId, questionId);
  await database.query({
    text: `
      UPDATE questions
      SET archived_at = now(), updated_at = timezone('utc', now())
      WHERE id = $1;`,
    values: [question.id],
  });
}

const questionModel = {
  findAllByUser,
  findOne,
  create,
  answer,
  reflect,
  archive,
};

export default questionModel;
