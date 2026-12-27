import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import useSWR from "swr";
import { Button } from "src/components/ui/button";
import { Input } from "src/components/ui/input";
import Card, { LoadError } from "components/Card.jsx";
import FormError from "components/FormError.jsx";
import { useSubmit } from "hooks/useSubmit.js";
import theses from "models/disputation-theses.json";
import routineService from "services/routineService.js";
import studyService from "services/studyService.js";
import { fetchAPI } from "utils/fetcher.js";
import { formatStudyDate } from "utils/study.js";

const ROUTINE_TEMPLATE = "disputa";

export default function DisputasPage() {
  const router = useRouter();
  const { data, error, mutate } = useSWR("/api/v1/disputations", fetchAPI);
  const { submit, isSaving, error: saveError } = useSubmit();
  const [title, setTitle] = useState("");

  const usedTitles = (data ?? []).map((disputation) => disputation.title);
  const suggestions = theses.filter((thesis) => !usedTitles.includes(thesis));

  async function start(newTitle) {
    const created = await submit(() =>
      studyService.createDisputation(newTitle),
    );
    if (created) router.push(`/estudos/disputas/${created.id}`);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Disputas</h1>
        <p className="text-muted-foreground">
          O método de São Tomás: primeiro as objeções mais fortes contra o que
          você pensa, depois a sua resposta, e por fim a réplica a cada uma.
        </p>
      </div>

      <WeeklyReminder />

      {error && !data && <LoadError onRetry={mutate} />}
      {!data && !error && (
        <p className="text-muted-foreground">Carregando...</p>
      )}

      {data?.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">As suas</h2>
          {data.map((disputation) => (
            <Card key={disputation.id}>
              <Link
                href={`/estudos/disputas/${disputation.id}`}
                className="font-serif text-xl font-semibold"
              >
                {disputation.title}
              </Link>
              <p className="text-sm text-muted-foreground">
                {disputation.completed_date
                  ? `Concluída em ${formatStudyDate(disputation.completed_date)}`
                  : "Rascunho"}
              </p>
            </Card>
          ))}
        </section>
      )}

      {data && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Começar uma</h2>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              start(title);
            }}
          >
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              aria-label="Questão a disputar"
              placeholder="Se é justo..."
              minLength={5}
              maxLength={200}
              required
            />
            <Button type="submit" disabled={isSaving}>
              Começar
            </Button>
          </form>
          <FormError error={saveError} />
          <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card px-4">
            {suggestions.map((thesis) => (
              <li
                key={thesis}
                className="flex items-center justify-between gap-3 py-2"
              >
                {thesis}
                <Button
                  variant="outline"
                  disabled={isSaving}
                  aria-label={`Disputar: ${thesis}`}
                  onClick={() => start(thesis)}
                >
                  Disputar
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function WeeklyReminder() {
  const { data: items, mutate } = useSWR("/api/v1/routine/items", fetchAPI);
  const { submit, isSaving, error } = useSubmit();
  if (!items) return null;
  if (items.some((item) => item.template_slug === ROUTINE_TEMPLATE)) {
    return null;
  }

  async function handleAdd() {
    const request = () =>
      routineService.createItem({ template_slug: ROUTINE_TEMPLATE });
    if (await submit(request)) mutate();
  }

  return (
    <>
      <Button
        variant="outline"
        className="self-start"
        disabled={isSaving}
        onClick={handleAdd}
      >
        Lembrar todo sábado na rotina
      </Button>
      <FormError error={error} />
    </>
  );
}

DisputasPage.title = "Disputas";
