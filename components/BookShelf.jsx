import { useState } from "react";
import Link from "next/link";
import useSWR, { useSWRConfig } from "swr";
import { Button } from "src/components/ui/button";
import Card, { LoadError } from "components/Card.jsx";
import FormError from "components/FormError.jsx";
import spiritualBookService from "services/spiritualBookService.js";
import { parseApiError } from "utils/api.js";
import { fetchAPI } from "utils/fetcher.js";
import { getBookUrl } from "utils/study.js";

// The books of one shelf, each read a passage a day.
export default function BookShelf({ shelf, title, children }) {
  const { data, error, mutate } = useSWR("/api/v1/spiritual-books", fetchAPI);

  const books = data?.filter((book) => book.shelf === shelf) ?? [];
  const isReading = (book) => book.status === "active";
  const reading = books.filter(isReading);
  const others = books.filter((book) => !isReading(book));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-muted-foreground">
          Um trecho por dia, na ordem, até o fim do livro. Ele aparece na sua
          página inicial. Se faltar um dia, você continua de onde parou.
        </p>
        {children}
      </div>

      {error && !data && <LoadError onRetry={mutate} />}
      {!data && !error && (
        <p className="text-muted-foreground">Carregando...</p>
      )}

      {reading.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Você está lendo</h2>
          {reading.map((book) => (
            <Book key={book.slug} book={book} onChange={mutate} />
          ))}
        </section>
      )}

      {data && (
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="text-lg font-semibold">Para começar</h2>
            <p className="text-sm text-muted-foreground">
              Um de cada vez costuma render mais.
            </p>
          </div>
          {others.map((book) => (
            <Book key={book.slug} book={book} onChange={mutate} />
          ))}
        </section>
      )}
    </div>
  );
}

const START_LABELS = {
  paused: "Continuar",
  completed: "Ler de novo",
};

function Book({ book, onChange }) {
  const { mutate: mutateAll } = useSWRConfig();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);
  const isActive = book.status === "active";

  async function send(action) {
    setIsSaving(true);
    const response = await action(book.slug);
    setError(response.ok ? null : await parseApiError(response));
    await onChange();
    // Starting over changes which passage comes next.
    mutateAll((key) =>
      String(key).includes(`/spiritual-books/${book.slug}/passage`),
    );
    setIsSaving(false);
  }

  return (
    <Card as="article">
      <div>
        <h3 className="font-serif text-xl leading-tight font-semibold">
          {book.title}
        </h3>
        <p className="text-sm text-muted-foreground">
          {book.author}
          {book.language === "en" && ", em inglês"}
        </p>
      </div>
      <p>{book.description}</p>
      <p className="text-sm text-muted-foreground">{describeProgress(book)}</p>
      <div className="flex flex-wrap gap-2">
        {isActive ? (
          <>
            <Button asChild>
              <Link href={getBookUrl(book)}>Ler o trecho de hoje</Link>
            </Button>
            <Button
              variant="ghost"
              disabled={isSaving}
              onClick={() => send(spiritualBookService.pause)}
            >
              Pausar
            </Button>
          </>
        ) : (
          <Button
            variant="outline"
            disabled={isSaving}
            onClick={() => send(spiritualBookService.start)}
          >
            {isSaving
              ? "Preparando..."
              : (START_LABELS[book.status] ?? "Começar")}
          </Button>
        )}
      </div>
      <FormError error={error} />
    </Card>
  );
}

function describeProgress(book) {
  if (book.status === "completed") return "Terminado.";
  if (book.status) {
    return `${book.passages_read} de ${book.total_passages} trechos lidos.`;
  }
  return `${book.days} dias.`;
}
