import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { Button } from "src/components/ui/button";
import Card from "components/Card.jsx";
import FormError from "components/FormError.jsx";
import { ReadingMetaBadges } from "components/ReadingBadges.jsx";
import readingService from "services/readingService.js";
import { parseApiError } from "utils/api.js";
import { fetchAPI } from "utils/fetcher.js";
import { getNextReadingKey } from "utils/readings.js";

const OPENING_LENGTH = 400;

// The suggestion stays the same until it is read or swapped: it must not
// change under the finger, and /leituras opens the one shown here.
const KEEP_SUGGESTION = {
  revalidateOnFocus: false,
  revalidateOnReconnect: false,
  revalidateIfStale: false,
};

async function fetchOpening([, readingId]) {
  const { content } = await fetchAPI(`/api/v1/readings/${readingId}`);
  const page = new DOMParser().parseFromString(content ?? "", "text/html");
  const text = [...page.querySelectorAll("p")]
    .map((paragraph) => paragraph.textContent.trim())
    .filter(Boolean)
    .join(" ");
  return text.slice(0, OPENING_LENGTH);
}

export default function QuickReading() {
  const {
    data: reading,
    isLoading,
    mutate,
  } = useSWR(getNextReadingKey(), fetchAPI, KEEP_SUGGESTION);
  const { data: opening } = useSWR(
    reading ? ["reading-opening", reading.id] : null,
    fetchOpening,
    KEEP_SUGGESTION,
  );
  const [isSwapping, setIsSwapping] = useState(false);
  const [error, setError] = useState(null);

  if (isLoading) {
    return (
      <div
        aria-label="Carregando uma leitura"
        className="h-72 animate-pulse rounded-2xl bg-muted"
      />
    );
  }
  if (!reading) return null;

  async function handleSwap() {
    setIsSwapping(true);
    setError(null);
    try {
      const response = await readingService.saveLog({
        reading_id: reading.id,
        status: "skipped",
      });
      if (response.ok) await mutate();
      else setError(await parseApiError(response));
    } catch {
      setError({ message: "Sem conexão. Tente de novo." });
    } finally {
      setIsSwapping(false);
    }
  }

  return (
    <Card>
      <h2 className="text-sm text-muted-foreground">
        Pegou o celular? Leia isto
      </h2>
      <Link href="/leituras" className="flex flex-col gap-3">
        <span>
          <span className="block font-serif text-2xl leading-tight font-semibold">
            {reading.title}
          </span>
          <span className="text-sm text-muted-foreground">
            {reading.author.name}
          </span>
        </span>
        {opening && (
          <span className="line-clamp-4 font-serif text-lg leading-relaxed">
            {opening}
          </span>
        )}
      </Link>
      <ReadingMetaBadges reading={reading} />
      <div className="flex gap-2">
        <Button asChild className="flex-1">
          <Link href="/leituras">
            {opening ? "Continuar lendo" : "Ler agora"}
          </Link>
        </Button>
        <Button variant="outline" disabled={isSwapping} onClick={handleSwap}>
          {isSwapping ? "Trocando..." : "Outra"}
        </Button>
      </div>
      <FormError error={error} />
    </Card>
  );
}
