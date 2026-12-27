import database from "infra/database.js";
import localDate from "infra/date.js";
import { ValidationError, NotFoundError } from "infra/errors.js";
import readingGoalModel from "models/reading-goal.js";
import philosophyBooks from "models/philosophy-books.json";
import reviewModel from "models/review.js";
import seasonModel from "models/season.js";
import templates from "models/routine-templates.json";

const PERIODS = ["morning", "afternoon", "evening", "anytime"];
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const OBLIGATION_KEYS = ["mass", "fast", "abstinence", "friday_penance"];
const WEEK_LENGTH = 7;
const PHILOSOPHY_SLUGS = philosophyBooks.map(({ slug }) => slug);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ITEM_COLUMNS = `
  *,
  to_char(due_date, 'YYYY-MM-DD') AS due_date,
  to_char(start_date, 'YYYY-MM-DD') AS start_date,
  to_char(end_date, 'YYYY-MM-DD') AS end_date,
  to_char(archived_date, 'YYYY-MM-DD') AS archived_date,
  to_char(penance_since, 'YYYY-MM-DD') AS penance_since`;

const SETTINGS_COLUMNS = `
  *,
  to_char(weekly_focus_week, 'YYYY-MM-DD') AS weekly_focus_week,
  to_char(last_confession_date, 'YYYY-MM-DD') AS last_confession_date`;

async function getDay(userId, requestedDate) {
  const today = localDate.getTodayDateOnly();
  const date = requestedDate ?? today;
  validateRecentDate(date);

  await createDefaultItems(userId);
  await readingGoalModel.syncLogs(userId);

  const from = localDate.addDays(today, -(WEEK_LENGTH - 1));
  const history = await loadHistory(userId, from, today);
  const items = getItemsForDate(history, date);

  return {
    user_id: userId,
    date,
    is_light_day: history.lightDays.has(date),
    items,
    obligation_checks: history.obligationChecks
      .filter((check) => check.date === date)
      .map((check) => check.obligation_key),
    week: Array.from({ length: WEEK_LENGTH }, (_, index) => {
      const day = localDate.addDays(from, index);
      const dayItems = getItemsForDate(history, day);
      return {
        date: day,
        done: dayItems.filter((item) => item.is_done).length,
        total: dayItems.length,
      };
    }),
    settings: await getSettings(userId),
  };
}

async function loadHistory(userId, from, to) {
  const [items, checks, obligationChecks, lightDays, autoStatus] =
    await Promise.all([
      findRows(
        `SELECT ${ITEM_COLUMNS} FROM routine_items
         WHERE user_id = $1
         ORDER BY routine_items.position, routine_items.created_at;`,
        [userId],
      ),
      // One-off items stay done forever, so their checks are never bounded.
      findRows(
        `SELECT c.item_id, to_char(c.check_date, 'YYYY-MM-DD') AS date
         FROM routine_checks c
         JOIN routine_items i ON i.id = c.item_id
         WHERE
           i.user_id = $1
           AND (i.due_date IS NOT NULL OR c.check_date BETWEEN $2 AND $3);`,
        [userId, from, to],
      ),
      findRows(
        `SELECT obligation_key, to_char(check_date, 'YYYY-MM-DD') AS date
         FROM obligation_checks
         WHERE user_id = $1 AND check_date BETWEEN $2 AND $3;`,
        [userId, from, to],
      ),
      findRows(
        `SELECT to_char(light_date, 'YYYY-MM-DD') AS date
         FROM routine_light_days
         WHERE user_id = $1 AND light_date BETWEEN $2 AND $3;`,
        [userId, from, to],
      ),
      loadAutoStatus(userId, from, to),
    ]);

  const checksByItem = new Map();
  for (const check of checks) {
    if (!checksByItem.has(check.item_id)) checksByItem.set(check.item_id, []);
    checksByItem.get(check.item_id).push(check.date);
  }

  return {
    items,
    checksByItem,
    obligationChecks,
    lightDays: new Set(lightDays.map((day) => day.date)),
    autoStatus,
  };
}

// For each automatic source, maps a day to `true` (done) or `false` (owed but
// not done). A day that is missing from the map owed nothing.
async function loadAutoStatus(userId, from, to) {
  const timezone = localDate.getTimezone();

  const [
    diary,
    goals,
    readings,
    reviews,
    dueQueue,
    bookLogs,
    bookReadings,
    disputations,
  ] = await Promise.all([
    findRows(
      `SELECT DISTINCT to_char(entry_date, 'YYYY-MM-DD') AS date
       FROM diary_entries
       WHERE user_id = $1 AND entry_date BETWEEN $2 AND $3;`,
      [userId, from, to],
    ),
    findRows(
      `SELECT to_char(l.log_date, 'YYYY-MM-DD') AS date, bool_and(l.confirmed) AS is_done
       FROM reading_goal_logs l
       JOIN reading_goals g ON g.id = l.goal_id
       WHERE g.user_id = $1 AND l.log_date BETWEEN $2 AND $3 AND l.target_pages > 0
       GROUP BY l.log_date;`,
      [userId, from, to],
    ),
    findRows(
      `SELECT DISTINCT to_char(updated_at AT TIME ZONE $4, 'YYYY-MM-DD') AS date
       FROM reading_logs
       WHERE
         user_id = $1
         AND status = 'read'
         AND (updated_at AT TIME ZONE $4)::date BETWEEN $2 AND $3;`,
      [userId, from, to, timezone],
    ),
    findRows(
      `SELECT DISTINCT to_char(r.completed_at AT TIME ZONE $4, 'YYYY-MM-DD') AS date
       FROM reviews r
       JOIN topics t ON t.id = r.topic_id
       WHERE
         t.user_id = $1
         AND r.type <> 'initial_study'
         AND (r.completed_at AT TIME ZONE $4)::date BETWEEN $2 AND $3;`,
      [userId, from, to, timezone],
    ),
    reviewModel.getDueQueueForUser(userId),
    findRows(
      `SELECT DISTINCT
         to_char(l.log_date, 'YYYY-MM-DD') AS date,
         r.book_slug = ANY($4::text[]) AS is_philosophy
       FROM spiritual_reading_logs l
       JOIN spiritual_readings r ON r.id = l.reading_id
       WHERE r.user_id = $1 AND l.log_date BETWEEN $2 AND $3;`,
      [userId, from, to, PHILOSOPHY_SLUGS],
    ),
    findRows(
      `SELECT
         to_char(started_date, 'YYYY-MM-DD') AS since,
         book_slug = ANY($2::text[]) AS is_philosophy
       FROM spiritual_readings
       WHERE user_id = $1 AND status = 'active'
       ORDER BY spiritual_readings.started_date;`,
      [userId, PHILOSOPHY_SLUGS],
    ),
    findRows(
      `SELECT to_char(completed_date, 'YYYY-MM-DD') AS date
       FROM disputations
       WHERE user_id = $1 AND completed_date BETWEEN $2 AND $3;`,
      [userId, localDate.addDays(from, 1 - WEEK_LENGTH), to],
    ),
  ]);

  const everyDay = Array.from(
    { length: localDate.diffInDays(from, to) + 1 },
    (_, index) => localDate.addDays(from, index),
  );
  const ownedDaily = (doneRows) => {
    const doneDates = new Set(doneRows.map((row) => row.date));
    return new Map(everyDay.map((day) => [day, doneDates.has(day)]));
  };

  const studyReview = new Map(reviews.map((row) => [row.date, true]));
  if (dueQueue.length > 0) {
    studyReview.set(localDate.getTodayDateOnly(), false);
  }

  function getBookStatus(isPhilosophy) {
    const isFromShelf = (row) => row.is_philosophy === isPhilosophy;
    const since = bookReadings.find(isFromShelf)?.since;
    return new Map([
      ...everyDay
        .filter((day) => since && day >= since)
        .map((day) => [day, false]),
      ...bookLogs.filter(isFromShelf).map((row) => [row.date, true]),
    ]);
  }

  // Once a week, on any day of it: it counts for the seven days that follow.
  const disputation = new Map(
    everyDay.map((day) => [
      day,
      disputations.some(({ date }) => {
        const age = localDate.diffInDays(date, day);
        return age >= 0 && age < WEEK_LENGTH;
      }),
    ]),
  );

  return {
    spiritual_book: getBookStatus(false),
    philosophy_book: getBookStatus(true),
    disputation,
    diary: ownedDaily(diary),
    quick_reading: ownedDaily(readings),
    reading_goal: new Map(goals.map((row) => [row.date, row.is_done])),
    study_review: studyReview,
  };
}

function getItemsForDate(history, date) {
  const isLightDay = history.lightDays.has(date);

  return history.items
    .map((item) => ({
      ...item,
      is_done: isDoneOn(history, item, date),
    }))
    .filter((item) => isScheduledOn(history, item, date))
    .filter(
      (item) =>
        !isLightDay ||
        item.is_essential ||
        item.is_done ||
        item.due_date === date,
    );
}

function isDoneOn(history, item, date) {
  if (item.auto_source) {
    return history.autoStatus[item.auto_source].get(date) === true;
  }
  return (history.checksByItem.get(item.id) ?? []).includes(date);
}

function isScheduledOn(history, item, date) {
  if (item.start_date > date) return false;
  if (item.end_date && item.end_date < date) return false;
  if (item.archived_date && item.archived_date <= date) return false;

  if (item.auto_source && !history.autoStatus[item.auto_source].has(date)) {
    return false;
  }

  // A one-off item stays on the list from its date until the day it is done.
  if (item.due_date) {
    const doneOn = (history.checksByItem.get(item.id) ?? []).sort()[0];
    return item.due_date <= date && (!doneOn || date <= doneOn);
  }

  return item.weekdays.includes(localDate.getWeekday(date));
}

// Most recent missed day, up to a week back, of each item on which the user
// asked for a penance.
async function findMissedCommitments(userId) {
  const today = localDate.getTodayDateOnly();
  const from = localDate.addDays(today, -WEEK_LENGTH);
  const history = await loadHistory(userId, from, today);
  const missed = [];

  for (const item of history.items) {
    if (!item.penance_since || item.auto_source) continue;

    for (let offset = 1; offset <= WEEK_LENGTH; offset++) {
      const date = localDate.addDays(today, -offset);
      if (date < item.penance_since) break;
      if (history.lightDays.has(date)) continue;
      if (item.due_date && item.due_date !== date) continue;

      if (
        isScheduledOn(history, item, date) &&
        !isDoneOn(history, item, date)
      ) {
        missed.push({ item_id: item.id, title: item.title, date });
        break;
      }
    }
  }

  return missed;
}

async function createDefaultItems(userId) {
  const existing = await findRows(
    `SELECT 1 FROM routine_items WHERE user_id = $1 LIMIT 1;`,
    [userId],
  );
  if (existing.length > 0) return;

  await insertTemplates(
    userId,
    templates.filter((item) => item.is_default),
  );
}

// Coming back to the list doesn't charge penances for the days away from it.
async function insertTemplates(userId, chosenTemplates) {
  const rows = chosenTemplates.map((template) => ({
    ...template,
    weekdays: template.weekdays ?? EVERY_DAY,
    is_essential: template.is_essential ?? false,
    position: templates.indexOf(template),
    start_date: template.start_date ?? localDate.getTodayDateOnly(),
  }));

  return await findRows(
    `INSERT INTO routine_items
       (user_id, template_slug, title, cue, period, weekdays, link, auto_source, is_essential, position, start_date, end_date, season)
     SELECT $1, t.slug, t.title, t.cue, t.period, t.weekdays, t.link, t.auto_source, t.is_essential, t.position, t.start_date, t.end_date, t.season
     FROM jsonb_to_recordset($2::jsonb) AS t(
       slug text, title text, cue text, period text, weekdays integer[],
       link text, auto_source text, is_essential boolean, position integer,
       start_date date, end_date date, season text
     )
     ON CONFLICT (user_id, template_slug) DO UPDATE SET
       penance_since = CASE
         WHEN routine_items.archived_date IS NULL THEN routine_items.penance_since
         WHEN routine_items.penance_since IS NOT NULL THEN EXCLUDED.start_date
       END,
       archived_date = NULL,
       updated_at = timezone('utc', now())
     RETURNING ${ITEM_COLUMNS};`,
    [userId, JSON.stringify(rows)],
  );
}

async function findAllItems(userId) {
  await createDefaultItems(userId);
  return await findRows(
    `SELECT ${ITEM_COLUMNS} FROM routine_items
     WHERE
       user_id = $1
       AND archived_date IS NULL
       AND (end_date IS NULL OR end_date >= $2)
       AND (
         due_date IS NULL
         OR NOT EXISTS (SELECT 1 FROM routine_checks c WHERE c.item_id = routine_items.id)
       )
     ORDER BY routine_items.position, routine_items.created_at;`,
    [userId, localDate.getTodayDateOnly()],
  );
}

async function createItem(userId, inputValues) {
  const season = inputValues.season ? findSeason(inputValues.season) : null;

  if (season && inputValues.template_slug) {
    return await createSeasonChoice(userId, season, inputValues.template_slug);
  }

  if (inputValues.template_slug) {
    const template = templates.find(
      (item) => item.slug === inputValues.template_slug,
    );
    if (!template) {
      throw new ValidationError({
        message: "Unknown routine template",
        action: "Choose one of the suggested items",
      });
    }
    await createDefaultItems(userId);
    const [item] = await insertTemplates(userId, [template]);
    return item;
  }

  const item = normalizeItem({
    cue: null,
    period: "anytime",
    weekdays: EVERY_DAY,
    due_date: null,
    is_essential: false,
    penance_on_miss: false,
    ...pickEditable(inputValues),
  });
  if (season && item.due_date) throw oneOffError();

  const today = localDate.getTodayDateOnly();
  const startDate = season && season.start > today ? season.start : today;

  const rows = await findRows(
    `INSERT INTO routine_items
       (user_id, title, cue, period, weekdays, due_date, is_essential, penance_since, start_date, end_date, season)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING ${ITEM_COLUMNS};`,
    [
      userId,
      item.title,
      item.cue,
      item.period,
      item.weekdays,
      item.due_date,
      item.is_essential,
      item.penance_on_miss ? startDate : null,
      startDate,
      season?.end ?? null,
      season?.key ?? null,
    ],
  );
  return rows[0];
}

function findSeason(key) {
  const season = seasonModel.findUpcoming(key, localDate.getTodayDateOnly());
  if (!season) {
    throw new ValidationError({
      message: "This season is over or doesn't exist",
      action: "Choose the current season or the next one",
    });
  }
  return season;
}

async function createSeasonChoice(userId, season, slug) {
  const today = localDate.getTodayDateOnly();
  const choice = seasonModel.getChoice(season, slug);

  if (!choice || choice.end_date < today) {
    throw new ValidationError({
      message: "Unknown season offering",
      action: "Choose one of the suggestions of the season",
    });
  }

  await createDefaultItems(userId);

  // One reading per season: choosing another replaces it.
  if (choice.is_reading) {
    await database.query({
      text: `
        UPDATE routine_items
        SET archived_date = $4, updated_at = timezone('utc', now())
        WHERE
          user_id = $1
          AND season = $2
          AND template_slug <> $3
          AND starts_with(template_slug, $2 || ':leitura-')
          AND archived_date IS NULL;`,
      values: [userId, season.key, choice.slug, today],
    });
  }

  const [item] = await insertTemplates(userId, [
    {
      ...choice,
      season: season.key,
      start_date: choice.start_date > today ? choice.start_date : today,
    },
  ]);
  return item;
}

function oneOffError() {
  return new ValidationError({
    message: "This item can't be a one-off task",
    action: "Choose the days of the week instead",
  });
}

async function updateItem(itemId, userId, inputValues) {
  const current = await findItem(itemId, userId);
  const item = normalizeItem({
    ...current,
    penance_on_miss: current.penance_since !== null,
    ...pickEditable(inputValues),
  });

  if (item.penance_on_miss && current.auto_source) {
    throw new ValidationError({
      message: "Automatic items can't have a penance",
      action: "Reading goals already have their own penances",
    });
  }

  if (item.due_date && (current.auto_source || current.season)) {
    throw oneOffError();
  }

  // Past days were lived under the old schedule, so a new one only counts for
  // penances from today on.
  const keepsSchedule =
    item.due_date === current.due_date &&
    item.weekdays.join() === current.weekdays.join();
  const penanceSince =
    keepsSchedule && current.penance_since
      ? current.penance_since
      : localDate.getTodayDateOnly();

  const rows = await findRows(
    `UPDATE routine_items
     SET
       title = $2,
       cue = $3,
       period = $4,
       weekdays = $5,
       due_date = $6,
       is_essential = $7,
       penance_since = $8,
       updated_at = timezone('utc', now())
     WHERE id = $1
     RETURNING ${ITEM_COLUMNS};`,
    [
      itemId,
      item.title,
      item.cue,
      item.period,
      item.weekdays,
      item.due_date,
      item.is_essential,
      item.penance_on_miss ? penanceSince : null,
    ],
  );
  return rows[0];
}

// Items are archived, not deleted, so that past days keep their history.
async function archiveItem(itemId, userId) {
  await findItem(itemId, userId);
  const rows = await findRows(
    `UPDATE routine_items
     SET archived_date = $2, updated_at = timezone('utc', now())
     WHERE id = $1
     RETURNING ${ITEM_COLUMNS};`,
    [itemId, localDate.getTodayDateOnly()],
  );
  return rows[0];
}

async function findItem(itemId, userId) {
  const rows = UUID_REGEX.test(itemId ?? "")
    ? await findRows(
        `SELECT ${ITEM_COLUMNS} FROM routine_items
         WHERE id = $1 AND user_id = $2 AND archived_date IS NULL;`,
        [itemId, userId],
      )
    : [];

  if (rows.length === 0) {
    throw new NotFoundError({
      message: "Routine item not found",
      action: "Verify the provided routine item ID and try again",
    });
  }
  return rows[0];
}

async function setCheck(userId, inputValues) {
  const date = inputValues.date ?? localDate.getTodayDateOnly();
  const today = localDate.getTodayDateOnly();

  if (![today, localDate.addDays(today, -1)].includes(date)) {
    throw new ValidationError({
      message: "Only today and yesterday can be changed",
      action: "Choose today or yesterday",
    });
  }
  if (typeof inputValues.is_done !== "boolean") {
    throw new ValidationError({
      message: "`is_done` must be a boolean",
      action: "Inform whether the item was done",
    });
  }

  if (inputValues.obligation_key) {
    await setObligationCheck(userId, inputValues, date);
  } else {
    await setItemCheck(userId, inputValues, date);
  }

  return { user_id: userId, date, is_done: inputValues.is_done };
}

async function setObligationCheck(userId, inputValues, date) {
  if (!OBLIGATION_KEYS.includes(inputValues.obligation_key)) {
    throw new ValidationError({
      message: "Invalid obligation",
      action: `Use one of: ${OBLIGATION_KEYS.join(", ")}`,
    });
  }

  await database.query({
    text: inputValues.is_done
      ? `INSERT INTO obligation_checks (user_id, obligation_key, check_date)
         VALUES ($1, $2, $3) ON CONFLICT DO NOTHING;`
      : `DELETE FROM obligation_checks
         WHERE user_id = $1 AND obligation_key = $2 AND check_date = $3;`,
    values: [userId, inputValues.obligation_key, date],
  });
}

async function setItemCheck(userId, inputValues, date) {
  const item = await findItem(inputValues.item_id, userId);

  if (item.auto_source) {
    throw new ValidationError({
      message: "This item is checked automatically",
      action: "Complete the linked activity instead",
    });
  }

  await database.query({
    text: inputValues.is_done
      ? `INSERT INTO routine_checks (item_id, check_date)
         VALUES ($1, $2) ON CONFLICT DO NOTHING;`
      : `DELETE FROM routine_checks WHERE item_id = $1 AND check_date = $2;`,
    values: [item.id, date],
  });

  if (inputValues.is_done) {
    await database.query({
      text: `
        DELETE FROM penances
        WHERE
          user_id = $1
          AND source = 'routine_item'
          AND source_id = $2
          AND assigned_date = $3
          AND status = 'pending';`,
      values: [userId, item.id, date],
    });
  }
}

async function getSettings(userId) {
  const rows = await findRows(
    `SELECT ${SETTINGS_COLUMNS} FROM routine_settings WHERE user_id = $1;`,
    [userId],
  );
  const settings = rows[0] ?? {
    weekly_focus: null,
    weekly_focus_cue: null,
    last_confession_date: null,
    confession_interval_days: 30,
  };

  return {
    weekly_focus: settings.weekly_focus,
    weekly_focus_cue: settings.weekly_focus_cue,
    is_weekly_focus_current:
      settings.weekly_focus !== null &&
      settings.weekly_focus_week === getWeekStart(),
    last_confession_date: settings.last_confession_date,
    confession_interval_days: settings.confession_interval_days,
  };
}

async function updateSettings(userId, inputValues) {
  validateSettings(inputValues);
  const today = localDate.getTodayDateOnly();

  if (typeof inputValues.is_light_day === "boolean") {
    await database.query({
      text: inputValues.is_light_day
        ? `INSERT INTO routine_light_days (user_id, light_date)
           VALUES ($1, $2) ON CONFLICT DO NOTHING;`
        : `DELETE FROM routine_light_days WHERE user_id = $1 AND light_date = $2;`,
      values: [userId, today],
    });
  }

  await database.query({
    text: `INSERT INTO routine_settings (user_id) VALUES ($1) ON CONFLICT DO NOTHING;`,
    values: [userId],
  });

  if ("weekly_focus" in inputValues) {
    await database.query({
      text: `
        UPDATE routine_settings
        SET
          weekly_focus = $2,
          weekly_focus_cue = $3,
          weekly_focus_week = $4,
          updated_at = timezone('utc', now())
        WHERE user_id = $1;`,
      values: [
        userId,
        inputValues.weekly_focus?.trim() || null,
        inputValues.weekly_focus_cue?.trim() || null,
        getWeekStart(),
      ],
    });
  }

  await database.query({
    text: `
      UPDATE routine_settings
      SET
        last_confession_date = CASE WHEN $4 THEN $2 ELSE last_confession_date END,
        confession_interval_days = COALESCE($3, confession_interval_days),
        updated_at = timezone('utc', now())
      WHERE user_id = $1;`,
    values: [
      userId,
      inputValues.last_confession_date ?? null,
      inputValues.confession_interval_days ?? null,
      inputValues.last_confession_date !== undefined,
    ],
  });

  return await getSettings(userId);
}

function getWeekStart() {
  const today = localDate.getTodayDateOnly();
  return localDate.addDays(today, -localDate.getWeekday(today));
}

async function findRows(text, values) {
  const result = await database.query({ text, values });
  return result.rows;
}

function pickEditable(inputValues) {
  const editable = [
    "title",
    "cue",
    "period",
    "weekdays",
    "due_date",
    "is_essential",
    "penance_on_miss",
  ];
  return Object.fromEntries(
    editable
      .filter((key) => inputValues[key] !== undefined)
      .map((key) => [key, inputValues[key]]),
  );
}

function normalizeItem(item) {
  if (
    typeof item.title !== "string" ||
    item.title.trim().length < 2 ||
    item.title.length > 200
  ) {
    throw new ValidationError({
      message: "Title must have between 2 and 200 characters",
      action: "Provide a valid title for the item",
    });
  }
  if (item.cue !== null && typeof item.cue !== "string") {
    throw new ValidationError({
      message: "Cue must be a text",
      action: "Describe when you will do it, or leave it empty",
    });
  }
  if (!PERIODS.includes(item.period)) {
    throw new ValidationError({
      message: "Invalid period",
      action: `Use one of: ${PERIODS.join(", ")}`,
    });
  }
  if (
    !Array.isArray(item.weekdays) ||
    item.weekdays.length === 0 ||
    item.weekdays.some((day) => !EVERY_DAY.includes(day))
  ) {
    throw new ValidationError({
      message: "Invalid weekdays",
      action: "Choose at least one day of the week, from 0 to 6",
    });
  }
  if (item.due_date !== null && !localDate.isValidDateOnly(item.due_date)) {
    throw new ValidationError({
      message: "Due date must be a valid date (YYYY-MM-DD)",
      action: "Inform the day of this task",
    });
  }
  if (
    typeof item.is_essential !== "boolean" ||
    typeof item.penance_on_miss !== "boolean"
  ) {
    throw new ValidationError({
      message: "`is_essential` and `penance_on_miss` must be booleans",
      action: "Verify the provided values",
    });
  }

  return {
    ...item,
    title: item.title.trim(),
    cue: item.cue?.trim() || null,
    weekdays: [...new Set(item.weekdays)].sort(),
  };
}

function validateRecentDate(date) {
  const today = localDate.getTodayDateOnly();
  const oldest = localDate.addDays(today, -(WEEK_LENGTH - 1));

  if (!localDate.isValidDateOnly(date) || date < oldest || date > today) {
    throw new ValidationError({
      message: "Date must be within the last seven days",
      action: "Choose a recent date (YYYY-MM-DD)",
    });
  }
}

function validateSettings(inputValues) {
  for (const key of ["weekly_focus", "weekly_focus_cue"]) {
    const value = inputValues[key];
    if (value != null && (typeof value !== "string" || value.length > 300)) {
      throw new ValidationError({
        message: `\`${key}\` must be a text of up to 300 characters`,
        action: "Write a shorter text",
      });
    }
  }

  const confession = inputValues.last_confession_date;
  if (
    confession != null &&
    (!localDate.isValidDateOnly(confession) ||
      confession > localDate.getTodayDateOnly())
  ) {
    throw new ValidationError({
      message: "Last confession must be a valid past date (YYYY-MM-DD)",
      action: "Inform the date of your last confession",
    });
  }

  const interval = inputValues.confession_interval_days;
  if (
    interval != null &&
    (!Number.isInteger(interval) || interval < 1 || interval > 365)
  ) {
    throw new ValidationError({
      message: "Confession interval must be between 1 and 365 days",
      action: "Choose how often you want to be reminded",
    });
  }
}

const routineModel = {
  getDay,
  findMissedCommitments,
  findAllItems,
  createItem,
  updateItem,
  archiveItem,
  setCheck,
  updateSettings,
};

export default routineModel;
