import Link from "next/link";
import { Button } from "src/components/ui/button";
import ReadingEnd from "components/ReadingEnd.jsx";

const FAST_READING_WORDS_PER_SECOND = 7;

// Lines such as "Reflexões" and "Oração" are headings in the source text.
function isHeading(paragraph) {
  return paragraph.length < 40 && !/[.!?;:,…”"]$/.test(paragraph);
}

export default function PassageText({ passage, setRead }) {
  const { book, number, total, sections } = passage;
  const isLast = number === total;

  return (
    <div className="flex flex-col gap-6">
      <article className="prose prose-lg max-w-none font-serif dark:prose-invert">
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

      <ReadingEnd
        key={number}
        isRead={passage.is_read}
        canUndo={passage.can_undo}
        minSeconds={Math.min(
          60,
          passage.word_count / FAST_READING_WORDS_PER_SECOND,
        )}
        question="Terminou este trecho?"
        doneLabel={isLast ? "Você terminou o livro. Deo gratias." : "Lido"}
        onSave={setRead}
      >
        {passage.is_read && !isLast && (
          <Button asChild className="self-start">
            <Link
              href={`/leituras/espirituais/${book.slug}?trecho=${number + 1}`}
            >
              Ler o próximo trecho
            </Link>
          </Button>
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
          Pocket Terço
        </a>
      </p>
    </div>
  );
}
