import pocketterco from "infra/sources/pocketterco.js";
import spiritualBookModel from "models/spiritual-book.js";

const words = (count, word = "a") => Array(count).fill(word).join(" ");
const chapter = (title, paragraphs, part_title = null) => ({
  part_title,
  title,
  paragraphs,
});
const allParagraphs = (items) => items.flatMap((item) => item.paragraphs);

describe("splitIntoPassages", () => {
  test("gives one chapter a day and skips the empty ones", () => {
    const passages = spiritualBookModel.splitIntoPassages([
      chapter("Um", [words(400)]),
      chapter("Vazio", []),
      chapter("Dois", [words(500)]),
    ]);
    expect(passages.map(({ sections }) => sections[0].title)).toEqual([
      "Um",
      "Dois",
    ]);
  });

  test("splits a long chapter between paragraphs, without losing text", () => {
    const paragraphs = Array.from({ length: 20 }, (_, index) =>
      words(100, `p${index}`),
    );
    const passages = spiritualBookModel.splitIntoPassages([
      chapter("Longo", paragraphs),
    ]);
    expect(passages.map(({ sections }) => sections[0].title)).toEqual([
      "Longo (1 de 3)",
      "Longo (2 de 3)",
      "Longo (3 de 3)",
    ]);
    expect(allParagraphs(passages.flatMap(({ sections }) => sections))).toEqual(
      paragraphs,
    );
  });

  test("joins a very short chapter to the next, but never across parts", () => {
    const passages = spiritualBookModel.splitIntoPassages([
      chapter("Curto", [words(50)], "Parte I"),
      chapter("Normal", [words(400)], "Parte I"),
      chapter("Fim", [words(50)], "Parte I"),
      chapter("Outro", [words(400)], "Parte II"),
    ]);
    expect(
      passages.map(({ sections }) => sections.map(({ title }) => title)),
    ).toEqual([["Curto", "Normal"], ["Fim"], ["Outro"]]);
  });
});

describe("Pocket Terço", () => {
  test("reads the chapters from the page of the reader", () => {
    const config = {
      book: {
        chapters: [
          {
            title: " Capítulo 1 ",
            partTitle: "Livro I",
            blocks: [
              { text: "Quem me segue\n não anda em trevas." },
              { text: " " },
            ],
          },
        ],
      },
    };
    const page = `<html><body><script type="application/json" id="book-reader-config">${JSON.stringify(config)}</script></body></html>`;

    expect(pocketterco.extractChapters(page)).toEqual([
      {
        part_title: "Livro I",
        title: "Capítulo 1",
        paragraphs: ["Quem me segue não anda em trevas."],
      },
    ]);
  });

  test("finds nothing in a page without the reader", () => {
    expect(pocketterco.extractChapters("<html></html>")).toEqual([]);
  });
});
