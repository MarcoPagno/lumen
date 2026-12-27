import { useState } from "react";
import useSWR from "swr";
import { Button } from "src/components/ui/button";
import { Input } from "src/components/ui/input";
import { Label } from "src/components/ui/label";
import { Textarea } from "src/components/ui/textarea";
import Card, { LoadError } from "components/Card.jsx";
import FormError from "components/FormError.jsx";
import QuoteText from "components/study/QuoteText.jsx";
import { useSubmit } from "hooks/useSubmit.js";
import studyService from "services/studyService.js";
import { fetchAPI } from "utils/fetcher.js";

const EMPTY_QUOTE = { content: "", author: "", source: "" };

export default function CitacoesPage() {
  const { data: quotes, error, mutate } = useSWR("/api/v1/quotes", fetchAPI);
  const { submit, error: removeError } = useSubmit();

  async function handleRemove(quote) {
    if (!window.confirm("Apagar esta citação?")) return;
    if (await submit(() => studyService.removeQuote(quote.id))) mutate();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Citações</h1>
        <p className="text-muted-foreground">
          Enquanto lê no app, selecione uma frase e toque em “Guardar citação”.
          Elas voltam, uma por vez, na sua página inicial.
        </p>
      </div>

      <details className="rounded-2xl border border-border bg-card p-4">
        <summary className="cursor-pointer font-medium">
          Copiar de um livro de papel
        </summary>
        <QuoteForm onSaved={mutate} />
      </details>

      {error && !quotes && <LoadError onRetry={mutate} />}
      {!quotes && !error && (
        <p className="text-muted-foreground">Carregando...</p>
      )}
      {quotes?.length === 0 && <p>Nenhuma citação guardada ainda.</p>}
      <FormError error={removeError} />

      {quotes?.map((quote) => (
        <Card key={quote.id} as="article">
          <QuoteText quote={quote} />
          <Button
            variant="ghost"
            className="self-start"
            onClick={() => handleRemove(quote)}
          >
            Apagar
          </Button>
        </Card>
      ))}
    </div>
  );
}

function QuoteForm({ onSaved }) {
  const [quote, setQuote] = useState(EMPTY_QUOTE);
  const { submit, isSaving, error } = useSubmit();
  const set = (event) =>
    setQuote({ ...quote, [event.target.name]: event.target.value });

  async function handleSubmit(event) {
    event.preventDefault();
    if (await submit(() => studyService.createQuote(quote))) {
      // The next one is likely to come from the same book.
      setQuote({ ...quote, content: "" });
      onSaved();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Label htmlFor="content">Citação</Label>
        <Textarea
          id="content"
          name="content"
          value={quote.content}
          onChange={set}
          maxLength={2000}
          required
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="author">Autor</Label>
        <Input id="author" name="author" value={quote.author} onChange={set} />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="source">Livro e página</Label>
        <Input id="source" name="source" value={quote.source} onChange={set} />
      </div>
      <Button type="submit" className="self-start" disabled={isSaving}>
        {isSaving ? "Salvando..." : "Guardar"}
      </Button>
      <FormError error={error} />
    </form>
  );
}

CitacoesPage.title = "Citações";
