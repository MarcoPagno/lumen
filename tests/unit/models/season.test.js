import localDate from "infra/date.js";
import seasonModel from "models/season.js";

const { getSeason, getUpcoming, getPhase, getReadingEntry, plans } =
  seasonModel;

const findReading = (season, slug) =>
  plans[season.slug].readings.find((reading) => reading.slug === slug);

describe("seasonModel", () => {
  test("knows the dates, also from one year to the next", () => {
    expect(getUpcoming("2026-12-25")).toMatchObject([
      { key: "lent-2027", start: "2027-02-10", end: "2027-03-27" },
      { key: "advent-2027", start: "2027-11-28", end: "2027-12-24" },
    ]);
    expect(getUpcoming("2027-03-27")[0].key).toBe("lent-2027");
    expect(getUpcoming("2027-03-28")[0].key).toBe("advent-2027");
    expect(getUpcoming("2026-12-24")[0].key).toBe("advent-2026");
  });

  test("announces a season some days ahead", () => {
    const lent = getSeason("lent", 2027);
    expect(getPhase(lent, "2027-01-30")).toBe("later");
    expect(getPhase(lent, "2027-01-31")).toBe("soon");
    expect(getPhase(lent, "2027-02-10")).toBe("active");
  });

  test.each([2026, 2027, 2028, 2038])(
    "the readings of %s use every entry and end on the right day",
    (year) => {
      for (const slug of ["lent", "advent"]) {
        const season = getSeason(slug, year);
        const days = localDate.diffInDays(season.start, season.end) + 1;
        for (const reading of plans[slug].readings) {
          const read = Array.from({ length: days }, (_, index) =>
            getReadingEntry(
              season,
              reading,
              localDate.addDays(season.start, index),
            ),
          ).filter(Boolean);
          // Only Advent varies in length: it drops the first prophecies.
          const isWhole = read.length === reading.entries.length;
          expect(isWhole || reading.slug === "lucas").toBe(true);
          expect(read).toEqual(reading.entries.slice(-read.length));
          expect(read.at(-1)).toEqual(reading.entries.at(-1));
        }
      }
    },
  );

  test("reads the Passion on Good Friday and Luke by the day of December", () => {
    const lent = getSeason("lent", 2027);
    const gospel = findReading(lent, "evangelho");
    expect(getReadingEntry(lent, gospel, "2027-02-10").title).toContain("50");
    expect(getReadingEntry(lent, gospel, "2027-02-14")).toBeNull(); // Sunday
    expect(getReadingEntry(lent, gospel, "2027-03-26").title).toBe(
      "São João 19",
    );

    const advent = getSeason("advent", 2027);
    const luke = findReading(advent, "lucas");
    for (const day of [1, 12, 24]) {
      const date = `2027-12-${String(day).padStart(2, "0")}`;
      expect(getReadingEntry(advent, luke, date).title).toBe(
        `São Lucas ${day}`,
      );
    }
  });

  test("the catalogue is consistent", () => {
    for (const { groups, offerings, readings } of Object.values(plans)) {
      const slugs = [...offerings, ...readings].map(({ slug }) => slug);
      expect(new Set(slugs).size).toBe(slugs.length);
      const groupSlugs = groups.map(({ slug }) => slug);
      for (const offering of offerings) {
        expect(groupSlugs).toContain(offering.group);
      }
    }
    expect(seasonModel.findText("spe-salvi-4")).toMatchObject({
      sections: [
        [32, 34],
        [49, 50],
      ],
    });
    expect(seasonModel.findText("nada")).toBeNull();
  });
});
