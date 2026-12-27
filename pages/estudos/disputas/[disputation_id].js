import { useId, useState } from "react";
import { useRouter } from "next/router";
import useSWR from "swr";
import { Plus } from "lucide-react";
import { Button } from "src/components/ui/button";
import { Label } from "src/components/ui/label";
import { Textarea } from "src/components/ui/textarea";
import { LoadError } from "components/Card.jsx";
import FormError from "components/FormError.jsx";
import { useSubmit } from "hooks/useSubmit.js";
import studyService from "services/studyService.js";
import { fetchAPI } from "utils/fetcher.js";
import { formatStudyDate } from "utils/study.js";

const MAX_OBJECTIONS = 10;
const EMPTY_OBJECTION = { text: "", reply: "" };

export default function DisputaPage() {
  const router = useRouter();
  const disputationId = router.query.disputation_id;
  const {
    data: disputation,
    error,
    mutate,
  } = useSWR(
    disputationId ? `/api/v1/disputations/${disputationId}` : null,
    fetchAPI,
    { revalidateOnFocus: false },
  );
  const { submit, isSaving, error: saveError } = useSubmit();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  if (error && !disputation) return <LoadError onRetry={mutate} />;
  if (!disputation) {
    return <p className="text-muted-foreground">Carregando...</p>;
  }

  async function handleSave(changes) {
    setIsSaved(false);
    const updated = await submit(() =>
      studyService.updateDisputation(disputation.id, changes),
    );
    if (updated) {
      await mutate(updated, { revalidate: false });
      setIsEditing(false);
      setIsSaved(true);
    }
  }

  async function handleRemove() {
    const isSure = window.confirm("Apagar esta disputa? Não dá para desfazer.");
    if (
      isSure &&
      (await submit(() => studyService.removeDisputation(disputation.id)))
    ) {
      router.push("/estudos/disputas");
    }
  }

  const isFinished = Boolean(disputation.completed_date);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-serif text-3xl leading-tight font-semibold">
          {disputation.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          {isFinished
            ? `Concluída em ${formatStudyDate(disputation.completed_date)}`
            : "Rascunho. Pode salvar e voltar quando quiser."}
        </p>
      </div>

      {isFinished && !isEditing ? (
        <>
          <DisputationText disputation={disputation} />
          <Button
            variant="outline"
            className="self-start"
            onClick={() => setIsEditing(true)}
          >
            Editar
          </Button>
        </>
      ) : (
        <DisputationForm
          disputation={disputation}
          isFinished={isFinished}
          isSaving={isSaving}
          onSave={handleSave}
        />
      )}

      <FormError error={saveError} />
      {isSaved && !saveError && (
        <p role="status" className="text-sm text-muted-foreground">
          Salvo.
        </p>
      )}

      <Button
        variant="ghost"
        className="self-start"
        disabled={isSaving}
        onClick={handleRemove}
      >
        Apagar disputa
      </Button>
    </div>
  );
}

function DisputationForm({ disputation, isFinished, isSaving, onSave }) {
  const [objections, setObjections] = useState(
    disputation.objections.length > 0
      ? disputation.objections
      : [EMPTY_OBJECTION, EMPTY_OBJECTION],
  );
  const [contrary, setContrary] = useState(disputation.contrary ?? "");
  const [answer, setAnswer] = useState(disputation.answer ?? "");
  const values = { objections, contrary, answer };

  function setObjection(index, changes) {
    setObjections((current) =>
      current.map((objection, position) =>
        position === index ? { ...objection, ...changes } : objection,
      ),
    );
  }

  return (
    <form
      className="flex flex-col gap-8"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ ...values, is_finished: true });
      }}
    >
      <Step
        title="1. Objeções"
        hint="O que diria de melhor alguém inteligente que discorda de você?"
      >
        {objections.map((objection, index) => (
          <Field
            key={index}
            label={`Objeção ${index + 1}`}
            value={objection.text}
            onChange={(text) => setObjection(index, { text })}
          />
        ))}
        {objections.length < MAX_OBJECTIONS && (
          <Button
            type="button"
            variant="outline"
            className="self-start"
            onClick={() => setObjections([...objections, EMPTY_OBJECTION])}
          >
            <Plus /> Outra objeção
          </Button>
        )}
      </Step>

      <Step
        title="2. Em sentido contrário (opcional)"
        hint="Uma frase, um autor ou um fato que aponta para a sua posição."
      >
        <Field
          label="Em sentido contrário"
          isLabelHidden
          value={contrary}
          onChange={setContrary}
        />
      </Step>

      <Step title="3. Respondo" hint="Sua posição e as razões dela.">
        <Field
          label="Sua resposta"
          isLabelHidden
          className="min-h-48"
          value={answer}
          onChange={setAnswer}
        />
      </Step>

      <Step
        title="4. Réplicas"
        hint="Onde cada objeção erra, ou o que há de verdade nela?"
      >
        {objections.map((objection, index) => (
          <div key={index} className="flex flex-col gap-2">
            {objection.text && (
              <p className="border-l-2 border-border pl-3 text-sm whitespace-pre-wrap text-muted-foreground">
                {objection.text}
              </p>
            )}
            <Field
              label={`Réplica à objeção ${index + 1}`}
              value={objection.reply}
              onChange={(reply) => setObjection(index, { reply })}
            />
          </div>
        ))}
      </Step>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isSaving}>
          {isFinished ? "Salvar" : "Concluir"}
        </Button>
        {!isFinished && (
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={() => onSave(values)}
          >
            Salvar rascunho
          </Button>
        )}
      </div>
    </form>
  );
}

function Step({ title, hint, children }) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      {children}
    </section>
  );
}

function Field({ label, isLabelHidden, value, onChange, className }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className={isLabelHidden ? "sr-only" : undefined}>
        {label}
      </Label>
      <Textarea
        id={id}
        className={className}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function DisputationText({ disputation }) {
  const { objections, contrary, answer } = disputation;

  return (
    <article className="prose prose-lg max-w-none font-serif dark:prose-invert [&_p]:whitespace-pre-wrap">
      <h2>Objeções</h2>
      <ol>
        {objections.map((objection, index) => (
          <li key={index}>
            <p>{objection.text}</p>
          </li>
        ))}
      </ol>
      {contrary && (
        <>
          <h2>Em sentido contrário</h2>
          <p>{contrary}</p>
        </>
      )}
      <h2>Respondo</h2>
      <p>{answer}</p>
      <h2>Réplicas</h2>
      <ol>
        {objections.map((objection, index) => (
          <li key={index}>
            <p>{objection.reply}</p>
          </li>
        ))}
      </ol>
    </article>
  );
}

DisputaPage.title = "Disputa";
