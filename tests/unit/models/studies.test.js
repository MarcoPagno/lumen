import localDate from "infra/date.js";
import questions from "models/great-questions.json";
import philosophyBooks from "models/philosophy-books.json";
import philosophyText from "models/philosophy-text.js";
import quoteModel from "models/quote.js";
import themes from "models/reading-themes.json";
import spiritualBookModel from "models/spiritual-book.js";

describe("Philosophy books", () => {
  test.each(philosophyBooks.map((book) => [book.slug, book]))(
    "%s has a clean text of the length announced",
    async (slug, book) => {
      const passages = spiritualBookModel.splitIntoPassages(
        await philosophyText.fetchChapters(slug),
      );
      expect(passages).toHaveLength(book.days);
      expect(JSON.stringify(passages)).not.toMatch(
        /Gutenberg|Footnote|\{\{|\]\]/i,
      );
    },
  );
});

describe("Great questions", () => {
  test("only use themes that the library has", () => {
    const known = themes.map(({ slug }) => slug);
    expect(known).toEqual(
      expect.arrayContaining(questions.flatMap((question) => question.themes)),
    );
  });
});

describe("Quote of the day", () => {
  const getTurns = (count, days) =>
    Array.from({ length: days }, (_, index) =>
      quoteModel.getTurn(count, localDate.addDays("2027-01-01", index)),
    );

  test("gives each quote one day of the cycle", () => {
    expect(new Set(getTurns(10, 10)).size).toBe(10);
  });

  test("with few quotes, most days of the week show none", () => {
    expect(getTurns(2, 7).filter((turn) => turn < 2)).toHaveLength(2);
  });
});
