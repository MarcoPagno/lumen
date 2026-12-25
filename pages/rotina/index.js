import { useState } from "react";
import useSWR from "swr";
import { Plus } from "lucide-react";
import { Button } from "src/components/ui/button";
import Card, { LoadError } from "components/Card.jsx";
import ConfessionSettings from "components/today/ConfessionSettings.jsx";
import RoutineItemForm from "components/today/RoutineItemForm.jsx";
import FormError from "components/FormError.jsx";
import routineService from "services/routineService.js";
import { parseApiError } from "utils/api.js";
import seasonModel from "models/season.js";
import templates from "models/routine-templates.json";
import { fetchAPI } from "utils/fetcher.js";
import { WEEKDAY_NAMES, formatShortDate } from "utils/dates.js";

const PERIODS = [
  { key: "morning", label: "Manhã" },
  { key: "afternoon", label: "Tarde" },
  { key: "evening", label: "Noite" },
  { key: "anytime", label: "Qualquer hora" },
];

export default function RotinaPage() {
  const { data, error, isLoading, mutate } = useSWR(
    "/api/v1/routine/items",
    fetchAPI,
  );
  const [isAdding, setIsAdding] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const items = data ?? [];

  const usedSlugs = items.map((item) => item.template_slug);
  const suggestions = templates.filter(
    (template) =>
      template.is_suggested !== false && !usedSlugs.includes(template.slug),
  );

  async function addSuggestion(slug) {
    const response = await routineService.createItem({ template_slug: slug });
    setSaveError(response.ok ? null : await parseApiError(response));
    mutate();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Minha rotina</h1>
        <p className="text-sm text-muted-foreground">
          O que aparece na sua lista de cada dia. Comece com pouco: é melhor um
          plano pequeno vivido todo dia do que um grande abandonado.
        </p>
      </div>

      {isAdding ? (
        <Card>
          <h2 className="font-medium">Novo compromisso</h2>
          <RoutineItemForm
            onSaved={() => {
              setIsAdding(false);
              mutate();
            }}
            onCancel={() => setIsAdding(false)}
          />
        </Card>
      ) : (
        <Button className="self-start" onClick={() => setIsAdding(true)}>
          <Plus /> Novo compromisso
        </Button>
      )}

      {isLoading && <p className="text-muted-foreground">Carregando...</p>}
      {error && <LoadError onRetry={mutate} />}

      {PERIODS.map((period) => {
        const periodItems = items.filter((item) => item.period === period.key);
        if (periodItems.length === 0) return null;
        return (
          <section key={period.key} className="flex flex-col gap-2">
            <h2 className="font-medium">{period.label}</h2>
            <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card">
              {periodItems.map((item) => (
                <EditableItem key={item.id} item={item} onChange={mutate} />
              ))}
            </ul>
          </section>
        );
      })}

      {data && suggestions.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-medium">Sugestões prontas</h2>
          <p className="text-sm text-muted-foreground">
            Acrescente uma por vez, quando as atuais já estiverem firmes.
          </p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((template) => (
              <Button
                key={template.slug}
                variant="outline"
                onClick={() => addSuggestion(template.slug)}
              >
                <Plus /> {template.title}
              </Button>
            ))}
          </div>
          <FormError error={saveError} />
        </section>
      )}

      <ConfessionSettings />
    </div>
  );
}

function EditableItem({ item, onChange }) {
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState(null);

  async function handleRemove() {
    if (!window.confirm(`Tirar “${item.title}” da rotina?`)) return;
    const response = await routineService.removeItem(item.id);
    if (response.ok) onChange();
    else setError(await parseApiError(response));
  }

  if (isEditing) {
    return (
      <li className="p-4">
        <RoutineItemForm
          item={item}
          onSaved={() => {
            setIsEditing(false);
            onChange();
          }}
          onCancel={() => setIsEditing(false)}
        />
      </li>
    );
  }

  return (
    <li className="flex items-center justify-between gap-2 px-4 py-3">
      <div className="min-w-0">
        <p className="font-medium">{item.title}</p>
        <p className="text-sm text-muted-foreground">{describeItem(item)}</p>
        <FormError error={error} />
      </div>
      <div className="flex shrink-0">
        <Button variant="ghost" onClick={() => setIsEditing(true)}>
          Editar
        </Button>
        <Button variant="ghost" onClick={handleRemove}>
          Tirar
        </Button>
      </div>
    </li>
  );
}

function describeItem(item) {
  return [
    item.season &&
      `${seasonModel.getName(item.season)}, até ${formatShortDate(item.end_date)}`,
    item.due_date
      ? formatShortDate(item.due_date)
      : item.weekdays.length === 7
        ? "todos os dias"
        : item.weekdays.map((day) => WEEKDAY_NAMES[day]).join(", "),
    item.cue,
    item.auto_source && "marca sozinho",
    item.is_essential && "essencial",
    item.penance_on_miss && "com penitência",
  ]
    .filter(Boolean)
    .join(" · ");
}

RotinaPage.title = "Minha rotina";
