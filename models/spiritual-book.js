import database from "infra/database.js";
import localDate from "infra/date.js";
import { NotFoundError, ValidationError } from "infra/errors.js";
import pocketterco from "infra/sources/pocketterco.js";
import philosophyBooks from "models/philosophy-books.json";
import philosophyText from "models/philosophy-text.js";
import routineModel from "models/routine.js";
import spiritualBooks from "models/spiritual-books.json";

// Books read a passage a day. It began with the spiritual ones, hence the
// name; philosophy now has a shelf of its own.
const catalogue = [
  ...spiritualBooks.map((book) => ({
    ...book,
    shelf: "spiritual",
    language: "pt",
    source_name: "Pocket Terço",
    source_url: pocketterco.getBookUrl(book.slug),
  })),
  ...philosophyBooks.map((book) => ({ ...book, shelf: "philosophy" })),
];

const SHELVES = {
  spiritual: { source: pocketterco, routineTemplate: "leitura-espiritual" },
  philosophy: {
    source: philosophyText,
    routineTemplate: "leitura-filosofia",
  },
};

const TEXT_TTL_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

// Changing these sizes renumbers the passages, and so moves the bookmark of
// everyone who is halfway through a book.
const LONG_CHAPTER_WORDS = 900;
const PART_WORDS = 800;
const SHORT_CHAPTER_WORDS = 150;

const READING_COLUMNS = `
  r.*,
  to_char(r.started_date, 'YYYY-MM-DD') AS started_date,
  (
    SELECT to_char(max(l.log_date), 'YYYY-MM-DD')
    FROM spiritual_reading_logs l
    WHERE l.reading_id = r.id
  ) AS last_read_date`;

const textCache = new Map();

function countWords(paragraphs) {
  return paragraphs.join(" ").split(/\s+/).filter(Boolean).length;
}

// One passage a day: a chapter, a part of a long one, or a very short one
// together with the next.
function splitIntoPassages(chapters) {
  const passages = [];
  let short = null;

  for (const chapter of chapters) {
    const words = countWords(chapter.paragraphs);
    if (words === 0) continue;

    const partCount =
      words > LONG_CHAPTER_WORDS ? Math.ceil(words / PART_WORDS) : 1;
    const parts = splitParagraphs(chapter.paragraphs, words / partCount);

    parts.forEach((paragraphs, index) => {
      const section = {
        title:
          parts.length > 1
            ? `${chapter.title} (${index + 1} de ${parts.length})`
            : chapter.title,
        paragraphs,
      };

      if (short && index === 0 && short.part_title === chapter.part_title) {
        short.sections.push(section);
      } else {
        passages.push({ part_title: chapter.part_title, sections: [section] });
      }
      short = null;
    });

    const last = passages.at(-1);
    const lastWords = countWords(
      last.sections.flatMap(({ paragraphs }) => paragraphs),
    );
    if (lastWords < SHORT_CHAPTER_WORDS) short = last;
  }

  return passages;
}

function splitParagraphs(paragraphs, targetWords) {
  const parts = [[]];
  let wordsSoFar = 0;

  for (const paragraph of paragraphs) {
    const words = countWords([paragraph]);
    // A paragraph goes to the part where most of it falls.
    if (
      parts.at(-1).length > 0 &&
      wordsSoFar + words / 2 > targetWords * parts.length
    ) {
      parts.push([]);
    }
    parts.at(-1).push(paragraph);
    wordsSoFar += words;
  }

  return parts;
}

async function loadPassages(slug) {
  const cached = textCache.get(slug);
  if (cached && Date.now() - cached.loadedAt < TEXT_TTL_IN_MILLISECONDS) {
    return cached.passages;
  }

  try {
    const passages = splitIntoPassages(
      await SHELVES[findBook(slug).shelf].source.fetchChapters(slug),
    );
    if (passages.length === 0) throw new Error(`No text found for ${slug}`);
    textCache.set(slug, { passages, loadedAt: Date.now() });
    return passages;
  } catch (error) {
    if (cached) return cached.passages;
    throw error;
  }
}

async function findAllByUser(userId) {
  const result = await database.query({
    text: `SELECT ${READING_COLUMNS} FROM spiritual_readings r WHERE r.user_id = $1;`,
    values: [userId],
  });
  return catalogue.map((book) =>
    describeBook(
      book,
      result.rows.find((row) => row.book_slug === book.slug),
    ),
  );
}

function describeBook(book, reading) {
  return {
    ...book,
    status: reading?.status ?? null,
    passages_read: reading?.passages_read ?? 0,
    total_passages: reading?.total_passages ?? null,
    last_read_date: reading?.last_read_date ?? null,
  };
}

function findBook(slug) {
  const book = catalogue.find((item) => item.slug === slug);
  if (!book) {
    throw new NotFoundError({
      message: "Spiritual book not found",
      action: "Choose one of the available books",
    });
  }
  return book;
}

async function findReading(userId, slug) {
  const result = await database.query({
    text: `
      SELECT ${READING_COLUMNS} FROM spiritual_readings r
      WHERE r.user_id = $1 AND r.book_slug = $2;`,
    values: [userId, slug],
  });
  if (result.rowCount === 0) {
    throw new NotFoundError({
      message: "Spiritual reading not found",
      action: "Start this book before reading it",
    });
  }
  return result.rows[0];
}

// Coming back to a paused book goes on from the same page; coming back to a
// finished one starts over.
async function start(userId, slug) {
  const book = findBook(slug);
  const passages = await loadPassages(slug);

  await database.query({
    text: `
      INSERT INTO spiritual_readings (user_id, book_slug, total_passages, started_date)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (user_id, book_slug) DO UPDATE SET
        passages_read = CASE
          WHEN spiritual_readings.status = 'completed' THEN 0
          ELSE spiritual_readings.passages_read
        END,
        status = 'active',
        total_passages = EXCLUDED.total_passages,
        started_date = CASE
          WHEN spiritual_readings.status = 'active' THEN spiritual_readings.started_date
          ELSE EXCLUDED.started_date
        END,
        updated_at = timezone('utc', now());`,
    values: [userId, slug, passages.length, localDate.getTodayDateOnly()],
  });
  await routineModel.createItem(userId, {
    template_slug: SHELVES[book.shelf].routineTemplate,
  });

  return describeBook(book, await findReading(userId, slug));
}

async function pause(userId, slug) {
  const book = findBook(slug);
  await database.query({
    text: `
      UPDATE spiritual_readings
      SET status = 'paused', updated_at = timezone('utc', now())
      WHERE user_id = $1 AND book_slug = $2 AND status = 'active';`,
    values: [userId, slug],
  });
  return describeBook(book, await findReading(userId, slug));
}

// Without a number, the passage of the day: the one read today, or the next.
async function getPassage(userId, slug, requestedNumber) {
  const book = findBook(slug);
  const reading = await findReading(userId, slug);
  const passages = await loadPassages(slug);

  const total = passages.length;
  const lastAllowed = Math.min(reading.passages_read + 1, total);
  const isReadToday = reading.last_read_date === localDate.getTodayDateOnly();
  const number =
    requestedNumber ??
    (isReadToday && reading.passages_read > 0
      ? Math.min(reading.passages_read, total)
      : lastAllowed);

  if (!Number.isInteger(number) || number < 1 || number > lastAllowed) {
    throw new ValidationError({
      message: "This passage can't be read yet",
      action: "Read the passages in order",
    });
  }

  const passage = passages[number - 1];
  return {
    book: {
      slug,
      title: book.title,
      author: book.author,
      shelf: book.shelf,
      language: book.language,
      translator: book.translator ?? null,
    },
    number,
    total,
    is_read: number <= reading.passages_read,
    can_undo: number === reading.passages_read && isReadToday,
    ...passage,
    word_count: countWords(
      passage.sections.flatMap(({ paragraphs }) => paragraphs),
    ),
    source_name: book.source_name,
    source_url: book.source_url,
  };
}

async function setRead(userId, slug, { number, is_read: isRead } = {}) {
  const book = findBook(slug);
  if (!Number.isInteger(number) || typeof isRead !== "boolean") {
    throw new ValidationError({
      message: "`number` must be an integer and `is_read` a boolean",
      action: "Inform which passage was read",
    });
  }

  const current = await findReading(userId, slug);
  const today = localDate.getTodayDateOnly();
  const isAlreadySo = isRead === number <= current.passages_read;

  if (!isAlreadySo) {
    const result = await database.query({
      text: isRead
        ? `
          WITH reading AS (
            UPDATE spiritual_readings
            SET
              passages_read = $2,
              status = CASE WHEN $2 >= total_passages THEN 'completed' ELSE status END,
              updated_at = timezone('utc', now())
            WHERE id = $1 AND passages_read = $2 - 1 AND $2 <= total_passages
            RETURNING id
          )
          INSERT INTO spiritual_reading_logs (reading_id, passage_number, log_date)
          SELECT id, $2::integer, $3::date FROM reading
          ON CONFLICT (reading_id, passage_number, log_date)
          DO UPDATE SET log_date = EXCLUDED.log_date
          RETURNING id;`
        : `
          WITH log AS (
            DELETE FROM spiritual_reading_logs
            USING spiritual_readings r
            WHERE
              r.id = reading_id
              AND reading_id = $1
              AND passage_number = $2
              AND log_date = $3
              AND r.passages_read = $2
            RETURNING reading_id
          )
          UPDATE spiritual_readings
          SET
            passages_read = $2 - 1,
            status = CASE WHEN status = 'completed' THEN 'active' ELSE status END,
            updated_at = timezone('utc', now())
          FROM log
          WHERE spiritual_readings.id = log.reading_id
          RETURNING spiritual_readings.id;`,
      values: [current.id, number, today],
    });

    if (result.rowCount === 0) {
      throw new ValidationError({
        message: "This passage can't be changed",
        action: "Read in order, and undo only the last passage of today",
      });
    }
  }

  return describeBook(book, await findReading(userId, slug));
}

const spiritualBookModel = {
  splitIntoPassages,
  findAllByUser,
  start,
  pause,
  getPassage,
  setRead,
};

export default spiritualBookModel;
