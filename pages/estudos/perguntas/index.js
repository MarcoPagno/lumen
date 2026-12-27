import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import useSWR from "swr";
import { Button } from "src/components/ui/button";
import { Input } from "src/components/ui/input";
import Card, { LoadError } from "components/Card.jsx";
import FormError from "components/FormError.jsx";
import { useSubmit } from "hooks/useSubmit.js";
import studyService from "services/studyService.js";
import { pluralize } from "utils/dates.js";
import { fetchAPI } from "utils/fetcher.js";
import { formatStudyDate } from "utils/study.js";

export default function PerguntasPage() {
  const router = useRouter();
  const { data, error, mutate } = useSWR("/api/v1/questions", fetchAPI);
  const { submit, isSaving, error: saveError } = useSubmit();
  const [title, setTitle] = useState("");

  async function choose(question) {
    const created = await submit(() => studyService.createQuestion(question));
    if (created) router.push(`/estudos/perguntas/${created.id}`);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Grandes perguntas</h1>
        <p className="text-muted-foreground">
          Escolha poucas e carregue por anos. Você responde hoje, e cada uma
          volta em 3 meses, depois em 6, depois todo ano. A resposta antiga só
          aparece quando a nova estiver escrita.
        </p>
      </div>

      {error && !data && <LoadError onRetry={mutate} />}
      {!data && !error && (
        <p className="text-muted-foreground">Carregando...</p>
      )}
      <FormError error={saveError} />

      {data?.questions.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">As suas</h2>
          {data.questions.map((question) => (
            <Card key={question.id}>
              <Link
                href={`/estudos/perguntas/${question.id}`}
                className="font-serif text-xl font-semibold"
              >
                {question.title}
              </Link>
              <p className="text-sm text-muted-foreground">
                {describeQuestion(question)}
              </p>
            </Card>
          ))}
        </section>
      )}

      {data && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Escolher uma</h2>
          <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card px-4">
            {data.suggestions.map(({ slug, title: suggestion }) => (
              <li
                key={slug}
                className="flex items-center justify-between gap-3 py-2"
              >
                {suggestion}
                <Button
                  variant="outline"
                  disabled={isSaving}
                  aria-label={`Responder: ${suggestion}`}
                  onClick={() => choose({ slug })}
                >
                  Responder
                </Button>
              </li>
            ))}
          </ul>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              choose({ title });
            }}
          >
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              aria-label="Sua própria pergunta"
              placeholder="Ou escreva a sua"
              minLength={5}
              maxLength={200}
              required
            />
            <Button type="submit" disabled={isSaving}>
              Criar
            </Button>
          </form>
        </section>
      )}
    </div>
  );
}

function describeQuestion({ answer_dates, is_due, next_answer_date }) {
  if (answer_dates.length === 0) return "Ainda sem resposta.";
  const count = pluralize(answer_dates.length, "resposta", "respostas");
  return is_due
    ? `${count}. Está na hora de responder de novo.`
    : `${count}. Volta em ${formatStudyDate(next_answer_date)}.`;
}

PerguntasPage.title = "Grandes perguntas";
