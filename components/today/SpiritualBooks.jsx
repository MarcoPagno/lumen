import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { Check } from "lucide-react";
import { Button } from "src/components/ui/button";
import Card, { LoadError } from "components/Card.jsx";
import PassageText from "components/PassageText.jsx";
import { usePassage } from "hooks/usePassage.js";
import { fetchAPI } from "utils/fetcher.js";
import { getBookUrl } from "utils/study.js";

const WORDS_PER_MINUTE = 200;

export default function SpiritualBooks({ date }) {
  const { data: books } = useSWR("/api/v1/spiritual-books", fetchAPI);

  return (books ?? [])
    .filter(
      (book) =>
        book.status === "active" ||
        (book.status === "completed" && book.last_read_date === date),
    )
    .map((book) => (
      <TodayPassage key={`${book.slug}-${date}`} book={book} date={date} />
    ));
}

function TodayPassage({ book, date }) {
  const { passage, error, retry, setRead } = usePassage(book.slug, date);
  const [isOpen, setIsOpen] = useState(false);

  if (error && !passage) {
    return (
      <Card>
        <h2 className="font-medium">{book.title}</h2>
        <LoadError onRetry={retry} />
      </Card>
    );
  }
  if (!passage) {
    return (
      <div
        aria-label={`Carregando ${book.title}`}
        className="h-64 animate-pulse rounded-2xl bg-muted"
      />
    );
  }

  if (passage.is_read && !isOpen) {
    const isFinished = passage.number === passage.total;
    const bookUrl = getBookUrl(book);

    return (
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3">
        <Link href={bookUrl} className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
          >
            <Check className="size-4" strokeWidth={3} />
          </span>
          {isFinished
            ? `Você terminou ${book.title}`
            : `${book.title}: trecho de hoje lido`}
        </Link>
        {!isFinished && (
          <Button asChild variant="outline">
            <Link href={`${bookUrl}?trecho=${passage.number + 1}`}>
              Ler mais um
            </Link>
          </Button>
        )}
      </div>
    );
  }

  const [section] = passage.sections;
  const minutes = Math.max(
    1,
    Math.round(passage.word_count / WORDS_PER_MINUTE),
  );

  return (
    <Card>
      <h2 className="text-sm text-muted-foreground">
        {book.title}, trecho {passage.number} de {passage.total}
      </h2>
      <p className="font-serif text-2xl leading-tight font-semibold">
        {section.title}
      </p>
      {passage.part_title && (
        <p className="text-sm text-muted-foreground">{passage.part_title}</p>
      )}
      {isOpen ? (
        <>
          <PassageText passage={passage} setRead={setRead} />
          <Button variant="ghost" onClick={() => setIsOpen(false)}>
            Fechar
          </Button>
        </>
      ) : (
        <>
          <p className="line-clamp-4 font-serif text-lg leading-relaxed">
            {section.paragraphs[0]}
          </p>
          <Button className="self-start" onClick={() => setIsOpen(true)}>
            Ler aqui, {minutes} min
          </Button>
        </>
      )}
    </Card>
  );
}
