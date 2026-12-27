import Link from "next/link";
import { Button } from "src/components/ui/button";
import ReadingEnd from "components/ReadingEnd.jsx";
import QuoteSelection from "components/study/QuoteSelection.jsx";
import { getBookUrl, getStudyUrl } from "utils/study.js";

const FAST_READING_WORDS_PER_SECOND = 7;

// Lines such as "Reflexões" and "Oração" are headings in the source text.
function isHeading(paragraph) {
  return paragraph.length < 40 && !/[.!?;:,…”"]$/.test(paragraph);
}

export default function PassageText({ passage, setRead }) {
  const { book, number, total, sections } = passage;
  const isLast = number === total;
  const source = `${book.title}, ${sections[0].title}`;

  return (
    <div className="flex flex-col gap-6">
      <QuoteSelection author={book.author} source={source}>
        <article
          lang={book.language}
          className="prose prose-lg max-w-none font-serif whitespace-pre-line dark:prose-invert"
        >
          {sections.map((section, index) => (
            <section key={section.title}>
              {index > 0 && <h2>{section.title}</h2>}
              {section.paragraphs.map((paragraph, position) =>
                isHeading(paragraph) ? (
                  <h3 key={position}>{paragraph}</h3>
                ) : (
                  <p key={position}>{paragraph}</p>
                ),
              )}
            </section>
          ))}
        </article>
      </QuoteSelection>

      <ReadingEnd
        key={number}
        isRead={passage.is_read}
        canUndo={passage.can_undo}
        minSeconds={Math.min(
          60,
          passage.word_count / FAST_READING_WORDS_PER_SECOND,
        )}
        question="Terminou este trecho?"
        doneLabel={isLast ? "Você terminou o livro." : "Lido"}
        onSave={setRead}
      >
        {passage.is_read && (
          <div className="flex flex-wrap gap-2">
            {!isLast && (
              <Button asChild>
                <Link href={`${getBookUrl(book)}?trecho=${number + 1}`}>
                  Ler o próximo trecho
                </Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link
                href={getStudyUrl({
                  title: book.title,
                  source: `${book.author}, ${source}`,
                })}
              >
                Estudar isto
              </Link>
            </Button>
          </div>
        )}
      </ReadingEnd>

      <p className="text-sm text-muted-foreground">
        Texto:{" "}
        <a
          href={passage.source_url}
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          {passage.source_name}
        </a>
        {book.translator && `, tradução de ${book.translator}`}
      </p>
    </div>
  );
}
