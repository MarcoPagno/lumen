import localDate from "infra/date.js";
import liturgicalCalendar from "models/liturgical-calendar.js";
import referenceCalendar from "tests/unit/fixtures/brazil-calendar.json";

const RANK_CODES = { solemnity: "S", feast: "F", memorial: "M" };
const COLOR_CODES = {
  white: "w",
  red: "r",
  green: "g",
  violet: "v",
  rose: "p",
};

const getDay = liturgicalCalendar.getDay;
const getKeys = (date) => getDay(date).obligations.map(({ key }) => key);
const getIndulgenceKeys = (date) =>
  getDay(date).indulgences.map(({ key }) => key);

describe("liturgicalCalendar", () => {
  // Rank and colour of each day in the calendar of Brazil published by
  // gcatholic.org, which doesn't rank Easter Sunday as a solemnity.
  test.each(Object.keys(referenceCalendar))(
    "matches the calendar of Brazil on every day of %s",
    (year) => {
      const expected = referenceCalendar[year].join(" ").split(" ");
      const { easter } = liturgicalCalendar.getYear(Number(year));

      const differences = expected.flatMap((code, index) => {
        const date = localDate.addDays(`${year}-01-01`, index);
        const day = getDay(date);
        const actual = (RANK_CODES[day.rank] ?? "-") + COLOR_CODES[day.color];
        return date === easter || actual === code
          ? []
          : [`${date}: expected ${code}, got ${actual} (${day.title})`];
      });

      expect(differences).toEqual([]);
      expect(expected.length).toBeGreaterThanOrEqual(365);
    },
  );

  test("computes Easter", () => {
    expect(liturgicalCalendar.getEaster(2024)).toBe("2024-03-31");
    expect(liturgicalCalendar.getEaster(2027)).toBe("2027-03-28");
    expect(liturgicalCalendar.getEaster(2038)).toBe("2038-04-25");
  });

  test("keeps in Brazil only four days of precept besides Sundays", () => {
    const precepts = Array.from({ length: 365 }, (_, index) =>
      localDate.addDays("2027-01-01", index),
    ).filter((date) => getDay(date).is_precept);

    expect(precepts).toEqual([
      "2027-01-01",
      "2027-05-27",
      "2027-12-08",
      "2027-12-25",
    ]);
    expect(getKeys("2026-10-12")).toEqual([]); // Aparecida
    expect(getKeys("2027-01-03")).toEqual(["mass"]); // any Sunday
  });

  test("asks for penance on Fridays, except on solemnities", () => {
    expect(getKeys("2026-12-18")).toEqual(["friday_penance"]);
    expect(getKeys("2027-02-12")).toEqual(["friday_penance"]); // Lent
    expect(getKeys("2026-08-07")).toEqual(["friday_penance"]);

    expect(getKeys("2026-12-25")).toEqual(["mass"]); // Christmas
    expect(getKeys("2027-03-19")).toEqual([]); // Saint Joseph, in Lent
    expect(getKeys("2027-04-02")).toEqual([]); // Easter octave
    expect(getKeys("2027-06-04")).toEqual([]); // Sacred Heart
  });

  test("asks for fast and abstinence only on Ash Wednesday and Good Friday", () => {
    expect(getKeys("2027-02-10")).toEqual(["fast", "abstinence"]);
    expect(getKeys("2027-03-26")).toEqual(["fast", "abstinence"]);
  });

  test("warns on the eve of a day of precept or of fasting", () => {
    expect(getDay("2027-02-09").notes[0]).toContain("jejum e abstinência");
    expect(getDay("2027-03-25").notes[0]).toContain("jejum e abstinência");
    expect(getDay("2026-12-24").notes[0]).toContain("Natal do Senhor");
    expect(getDay("2026-12-23").notes).toEqual([]);
  });

  test("transfers the solemnities that fall on impeded days", () => {
    expect(getDay("2027-04-05").title).toBe("Anunciação do Senhor");
    expect(getDay("2028-03-20").title).toContain("São José");
    expect(getDay("2024-12-08").title).toContain("Imaculada Conceição");
    expect(getDay("2025-11-01").title).toBe("Todos os Santos");
    expect(getDay("2025-11-02").title).toContain("Fiéis Defuntos");
  });

  test("offers the indulgences on their dates", () => {
    expect(getIndulgenceKeys("2026-12-31")).toEqual(["te-deum"]);
    expect(getIndulgenceKeys("2027-01-01")).toEqual(["veni-creator"]);
    expect(getIndulgenceKeys("2027-02-12")).toEqual(["crucifixo"]);
    expect(getIndulgenceKeys("2027-03-26")).toEqual(["adoracao-cruz"]);
    expect(getIndulgenceKeys("2027-04-04")).toEqual(["misericordia"]);
    expect(getIndulgenceKeys("2027-08-02")).toEqual(["porciuncula"]);
    expect(getIndulgenceKeys("2027-11-02")).toEqual(["cemiterio", "finados"]);
    expect(getIndulgenceKeys("2027-07-15")).toEqual([]);
  });

  test("knows the season, the reading cycles and the Marian antiphon", () => {
    expect(getDay("2026-12-24")).toMatchObject({
      season_name: "Advento",
      cycles: { sunday: "B", weekday: "ímpar" },
      marian_antiphon: "angelus",
    });
    expect(getDay("2027-05-16").marian_antiphon).toBe("regina-caeli");
    expect(getDay("2027-05-17").marian_antiphon).toBe("angelus");
  });
});
