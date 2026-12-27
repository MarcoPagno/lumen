import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { Plus } from "lucide-react";
import { Button } from "src/components/ui/button";
import Card, { LoadError } from "components/Card.jsx";
import { useToday } from "hooks/useToday.js";
import { fetchAPI } from "utils/fetcher.js";
import { formatStudyDate } from "utils/study.js";

export default function EstudosPage() {
  const today = useToday();
  const { data: topics, error, mutate } = useSWR("/api/v1/topics", fetchAPI);

  const isDue = (topic) =>
    topic.next_review_date && topic.next_review_date <= today?.date;
  const active = (topics ?? []).filter(({ status }) => status === "active");
  const due = active.filter(isDue);
  const waiting = active.filter((topic) => !isDue(topic));
  const finished = (topics ?? []).filter(
    ({ status }) => status === "completed",
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold">Meus temas</h1>
        <p className="text-muted-foreground">
          Você explica de memória, e o tema volta nos dias certos para não se
          perder.
        </p>
        <Button asChild className="self-start">
          <Link href="/temas/novo">
            <Plus /> Estudar tema novo
          </Link>
        </Button>
      </div>

      {error && !topics && <LoadError onRetry={mutate} />}
      {!topics && !error && (
        <p className="text-muted-foreground">Carregando...</p>
      )}
      {topics?.length === 0 && (
        <p>
          Nenhum tema ainda. Comece pelo que você leu por último: explique em
          poucas linhas, sem consultar.
        </p>
      )}

      {due.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Para revisar hoje</h2>
          {due.map((topic) => (
            <Card key={topic.id} className="flex-row items-center">
              <p className="flex-1 font-medium">{topic.title}</p>
              <Button asChild>
                <Link href={`/temas/${topic.id}/revisar`}>Revisar</Link>
              </Button>
            </Card>
          ))}
        </section>
      )}

      {waiting.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Em andamento</h2>
          <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card px-4">
            {waiting.map((topic) => (
              <li key={topic.id} className="py-3">
                <p className="font-medium">{topic.title}</p>
                <p className="text-sm text-muted-foreground">
                  {topic.next_review_date
                    ? `Volta em ${formatStudyDate(topic.next_review_date)}`
                    : "Sem revisão marcada"}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {finished.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Ciclo terminado</h2>
          {finished.map((topic) => (
            <FinishedTopic key={topic.id} topic={topic} />
          ))}
        </section>
      )}
    </div>
  );
}

function FinishedTopic({ topic }) {
  const [isOpen, setIsOpen] = useState(false);
  const { data, error, mutate } = useSWR(
    isOpen ? `/api/v1/topics/${topic.id}/reviews` : null,
    fetchAPI,
  );

  return (
    <Card>
      <h3 className="font-medium">{topic.title}</h3>
      <Button
        variant="outline"
        className="self-start"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? "Fechar" : "Ver minhas explicações"}
      </Button>
      {isOpen && error && !data && <LoadError onRetry={mutate} />}
      {isOpen && data && (
        <>
          {data.topic.source && (
            <p className="text-sm text-muted-foreground">
              Fonte: {data.topic.source}
            </p>
          )}
          {data.reviews.map((review) => (
            <div key={review.id} className="border-t border-border pt-3">
              <p className="text-sm text-muted-foreground">
                {formatStudyDate(review.completed_at.slice(0, 10))}
              </p>
              <p className="whitespace-pre-wrap">{review.content}</p>
            </div>
          ))}
        </>
      )}
    </Card>
  );
}

EstudosPage.title = "Estudos";
