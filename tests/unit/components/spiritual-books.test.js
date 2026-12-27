import { renderToStaticMarkup } from "react-dom/server";
import { SWRConfig, unstable_serialize } from "swr";
import SpiritualBooks from "components/today/SpiritualBooks.jsx";
import PassageText from "components/PassageText.jsx";

const date = "2026-12-25";
const book = {
  slug: "imitacao-de-cristo",
  title: "Imitação de Cristo",
  shelf: "spiritual",
  status: "active",
  last_read_date: null,
};
const passage = {
  book: {
    slug: book.slug,
    title: book.title,
    author: "Tomás de Kempis",
    shelf: "spiritual",
    language: "pt",
    translator: null,
  },
  number: 12,
  total: 143,
  is_read: false,
  can_undo: false,
  part_title: "Livro I",
  sections: [
    { title: "Capítulo 9", paragraphs: ["Grande coisa é obedecer.", "Oração"] },
  ],
  word_count: 600,
  source_url: "https://example.com",
};

function renderCard(books, currentPassage) {
  const key = [`/api/v1/spiritual-books/${book.slug}/passage`, date];
  return renderToStaticMarkup(
    <SWRConfig
      value={{
        fallback: {
          "/api/v1/spiritual-books": books,
          [unstable_serialize(key)]: currentPassage,
        },
      }}
    >
      <SpiritualBooks date={date} />
    </SWRConfig>,
  );
}

describe("SpiritualBooks", () => {
  test("shows today's passage of the book being read", () => {
    const html = renderCard([book], passage);
    expect(html).toContain("Imitação de Cristo, trecho 12 de 143");
    expect(html).toContain("Livro I");
    expect(html).toContain("Grande coisa é obedecer.");
    expect(html).toContain("Ler aqui, 3 min");
  });

  test("becomes one line once read", () => {
    const html = renderCard([book], { ...passage, is_read: true });
    expect(html).toContain("trecho de hoje lido");
    expect(html).not.toContain("Grande coisa");
    expect(html).toContain("trecho=13");
  });

  test("offers nothing more after the last passage", () => {
    const html = renderCard([book], { ...passage, is_read: true, number: 143 });
    expect(html).toContain("Você terminou Imitação de Cristo");
    expect(html).not.toContain("trecho=");
  });

  test("shows nothing for books not started or paused", () => {
    const books = [
      { ...book, status: null },
      { ...book, status: "paused" },
    ];
    expect(renderCard(books, passage)).toBe("");
  });
});

describe("PassageText", () => {
  test("leads to studying it, and to the shelf the book is on", () => {
    const html = renderToStaticMarkup(
      <PassageText
        passage={{
          ...passage,
          is_read: true,
          book: { ...passage.book, slug: "criton", shelf: "philosophy" },
        }}
        setRead={jest.fn()}
      />,
    );
    expect(html).toContain("/estudos/obras/criton?trecho=13");
    expect(html).toContain("/temas/novo?titulo=");
  });

  test("offers the next passage only after this one is read", () => {
    const render = (values) =>
      renderToStaticMarkup(
        <PassageText passage={{ ...passage, ...values }} setRead={jest.fn()} />,
      );
    expect(render({})).toContain("<h3>Oração</h3>");
    expect(render({})).not.toContain("trecho=13");
    expect(render({ is_read: true })).toContain("trecho=13");
    expect(render({ is_read: true, number: 143 })).toContain(
      "Você terminou o livro",
    );
  });
});
