import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import useSWR from "swr";
import { Button } from "src/components/ui/button";
import { Label } from "src/components/ui/label";
import { Textarea } from "src/components/ui/textarea";
import Card, { LoadError } from "components/Card.jsx";
import FormError from "components/FormError.jsx";
import { useSubmit } from "hooks/useSubmit.js";
import studyService from "services/studyService.js";
import { pluralize } from "utils/dates.js";
import { fetchAPI } from "utils/fetcher.js";
import { getThemeName } from "utils/readings.js";
import { formatStudyDate } from "utils/study.js";

const SUGGESTED_READINGS = 3;

export default function PerguntaPage() {
  const router = useRouter();
  const questionId = router.query.question_id;
  const {
    data: question,
    error,
    mutate,
  } = useSWR(questionId ? `/api/v1/questions/${questionId}` : null, fetchAPI, {
    revalidateOnFocus: false,
  });
  const { submit, isSaving, error: saveError } = useSubmit();
  const [isWriting, setIsWriting] = useState(false);

  if (error && !question) return <LoadError onRetry={mutate} />;
  if (!question) return <p className="text-muted-foreground">Carregando...</p>;

  async function save(request) {
    const updated = await submit(request);
    if (updated) {
      await mutate(updated, { revalidate: false });
      setIsWriting(false);
    }
  }

  async function handleArchive() {
    const isSure = window.confirm(
      "Deixar esta pergunta de lado? Suas respostas ficam guardadas.",
    );
    if (
      isSure &&
      (await submit(() => studyService.archiveQuestion(question.id)))
    ) {
      router.push("/estudos/perguntas");
    }
  }

  const isAskingNow =
    isWriting || (question.is_due && !question.is_answered_today);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-serif text-3xl leading-tight font-semibold">
        {question.title}
      </h1>

      {isAskingNow ? (
        <AnswerForm
          question={question}
          isSaving={isSaving}
          onSave={(content) =>
            save(() => studyService.answerQuestion(question.id, content))
          }
        />
      ) : (
        <p>
          Ela volta em {formatStudyDate(question.next_answer_date)}.{" "}
          <button
            type="button"
            className="min-h-10 cursor-pointer font-medium underline underline-offset-4"
            onClick={() => setIsWriting(true)}
          >
            {question.is_answered_today
              ? "Corrigir a resposta de hoje"
              : "Responder de novo agora"}
          </button>
        </p>
      )}
      <FormError error={saveError} />

      {!question.is_answered_today && question.answer_dates.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Você já respondeu{" "}
          {pluralize(question.answer_dates.length, "vez", "vezes")}, a última em{" "}
          {formatStudyDate(question.answer_dates.at(-1))}. As respostas antigas
          aparecem depois que você escrever a nova.
        </p>
      )}

      {question.is_answered_today && !isWriting && (
        <Answers
          answers={question.answers}
          isSaving={isSaving}
          onReflect={(reflection) =>
            save(() => studyService.reflectOnQuestion(question.id, reflection))
          }
        />
      )}

      <SuggestedReadings themes={question.themes} />

      <Button
        variant="ghost"
        className="self-start"
        disabled={isSaving}
        onClick={handleArchive}
      >
        Deixar esta pergunta de lado
      </Button>
    </div>
  );
}

function AnswerForm({ question, isSaving, onSave }) {
  const todaysAnswer = question.answers[0]?.content ?? "";
  const [content, setContent] = useState(todaysAnswer);

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(content);
      }}
    >
      <Label htmlFor="answer">O que você pensa hoje</Label>
      <Textarea
        id="answer"
        className="min-h-64"
        value={content}
        onChange={(event) => setContent(event.target.value)}
        placeholder="Tome uma posição e diga por quê. Pode ser provisória."
        required
      />
      <Button type="submit" className="self-start" disabled={isSaving}>
        {isSaving ? "Salvando..." : "Salvar resposta"}
      </Button>
    </form>
  );
}

function Answers({ answers, isSaving, onReflect }) {
  const [latest, ...earlier] = answers;
  const [reflection, setReflection] = useState(latest.reflection ?? "");

  return (
    <>
      <Answer answer={latest} />
      {earlier.length > 0 && (
        <>
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              onReflect(reflection);
            }}
          >
            <Label htmlFor="reflection">
              Compare com as anteriores. O que mudou, e por quê?
            </Label>
            <Textarea
              id="reflection"
              value={reflection}
              onChange={(event) => setReflection(event.target.value)}
              required
            />
            <Button
              type="submit"
              variant="outline"
              className="self-start"
              disabled={isSaving}
            >
              Salvar comparação
            </Button>
          </form>
          {earlier.map((answer) => (
            <Answer key={answer.id} answer={answer} />
          ))}
        </>
      )}
    </>
  );
}

function Answer({ answer }) {
  return (
    <Card as="article">
      <h2 className="text-sm text-muted-foreground">
        {formatStudyDate(answer.answer_date)}
      </h2>
      <p className="font-serif text-lg leading-relaxed whitespace-pre-wrap">
        {answer.content}
      </p>
      {answer.reflection && (
        <p className="border-t border-border pt-3 whitespace-pre-wrap">
          <span className="font-medium">O que mudou: </span>
          {answer.reflection}
        </p>
      )}
    </Card>
  );
}

function SuggestedReadings({ themes }) {
  const [theme] = themes;
  const { data } = useSWR(
    theme ? `/api/v1/readings?theme=${theme}&status=unread` : null,
    fetchAPI,
    { revalidateOnFocus: false },
  );
  if (!data?.items.length) return null;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Para pensar melhor</h2>
      <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card px-4">
        {data.items.slice(0, SUGGESTED_READINGS).map((reading) => (
          <li key={reading.id}>
            <Link href={`/leituras?id=${reading.id}`} className="block py-3">
              <span className="block font-medium">{reading.title}</span>
              <span className="text-sm text-muted-foreground">
                {reading.author.name}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-x-4">
        {themes.map((slug) => (
          <Link
            key={slug}
            href={`/leituras/biblioteca?theme=${slug}`}
            className="flex min-h-10 items-center text-sm underline underline-offset-4"
          >
            Mais sobre {getThemeName(slug).toLowerCase()}
          </Link>
        ))}
      </div>
    </section>
  );
}

PerguntaPage.title = "Grandes perguntas";
