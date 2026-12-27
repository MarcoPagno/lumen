import Link from "next/link";
import useSWR from "swr";
import { Button } from "src/components/ui/button";
import Card from "components/Card.jsx";
import QuoteText from "components/study/QuoteText.jsx";
import { fetchAPI } from "utils/fetcher.js";

export function DueQuestion() {
  const { data } = useSWR("/api/v1/questions", fetchAPI);
  const question = data?.questions.find(
    ({ is_due, answer_dates }) => is_due && answer_dates.length > 0,
  );
  if (!question) return null;

  return (
    <Card>
      <h2 className="text-sm text-muted-foreground">
        Uma pergunta sua está de volta
      </h2>
      <p className="font-serif text-2xl leading-tight font-semibold">
        {question.title}
      </p>
      <Button asChild className="self-start">
        <Link href={`/estudos/perguntas/${question.id}`}>
          Responder de novo
        </Link>
      </Button>
    </Card>
  );
}

export function QuoteOfTheDay({ date }) {
  const { data: quote } = useSWR(["/api/v1/quotes/today", date], ([key]) =>
    fetchAPI(key),
  );
  if (!quote) return null;

  return (
    <Card>
      <h2 className="text-sm text-muted-foreground">Você guardou isto</h2>
      <QuoteText quote={quote} />
    </Card>
  );
}
