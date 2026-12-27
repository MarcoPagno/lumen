import { useState } from "react";
import useSWR from "swr";
import { Plus } from "lucide-react";
import { Button } from "src/components/ui/button";
import { Input } from "src/components/ui/input";
import { Label } from "src/components/ui/label";
import Card, { LoadError } from "components/Card.jsx";
import FormError from "components/FormError.jsx";
import GoalPlanFields from "components/GoalPlanFields.jsx";
import GoalLogForm from "components/today/GoalLogForm.jsx";
import localDate from "infra/date.js";
import readingGoalService from "services/readingGoalService.js";
import { parseApiError } from "utils/api.js";
import { useToday } from "hooks/useToday.js";
import { useForm } from "hooks/useForm.js";
import { fetchAPI } from "utils/fetcher.js";
import { formatShortDate, pluralize } from "utils/dates.js";
import {
  describeTodayQuota,
  formatFullDate,
  getPlanValues,
  toPlanInput,
} from "utils/readingGoals.js";

export default function MetasPage() {
  const { data, error, isLoading, mutate } = useSWR(
    "/api/v1/reading-goals",
    fetchAPI,
  );
  const [isAdding, setIsAdding] = useState(false);
  const goals = data?.goals ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Metas de leitura</h1>
        {data?.streak > 0 && (
          <span className="text-sm text-muted-foreground">
            {pluralize(data.streak, "dia seguido", "dias seguidos")}
          </span>
        )}
      </div>

      {isAdding || (data && goals.length === 0) ? (
        <Card>
          <h2 className="font-medium">Nova meta</h2>
          <NewGoalForm
            onCreated={async () => {
              await mutate();
              setIsAdding(false);
            }}
          />
        </Card>
      ) : (
        <Button className="self-start" onClick={() => setIsAdding(true)}>
          <Plus /> Nova meta
        </Button>
      )}

      {isLoading && <div className="text-muted-foreground">Carregando...</div>}

      {error && <LoadError onRetry={mutate} />}

      {data && goals.length === 0 && (
        <p className="text-muted-foreground">
          Nenhuma meta de leitura ativa no momento.
        </p>
      )}

      <div className="flex flex-col gap-4">
        {goals.map((goal) => (
          <GoalCard key={goal.id} goal={goal} onChange={mutate} />
        ))}
      </div>
    </div>
  );
}

function NewGoalForm({ onCreated }) {
  const {
    formData,
    isLoading,
    setIsLoading,
    errorMessage,
    setErrorMessage,
    handleChange,
    resetForm,
  } = useForm({ title: "", total_pages: "" });
  const [plan, setPlan] = useState(() => getPlanValues());

  async function handleSubmit(event) {
    event.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const response = await readingGoalService.createGoal({
        title: formData.title,
        total_pages: Number(formData.total_pages),
        ...toPlanInput(plan),
      });
      if (response.ok) {
        resetForm();
        await onCreated();
        return;
      }
      setErrorMessage(await parseApiError(response));
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Label htmlFor="title">Livro</Label>
        <Input
          id="title"
          name="title"
          value={formData.title}
          onChange={handleChange}
          required
        />
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor="total_pages">Total de páginas</Label>
        <Input
          id="total_pages"
          name="total_pages"
          type="number"
          min="1"
          value={formData.total_pages}
          onChange={handleChange}
          required
        />
      </div>

      <GoalPlanFields
        plan={plan}
        onChange={setPlan}
        totalPages={Number(formData.total_pages)}
      />

      <Button type="submit" disabled={isLoading}>
        {isLoading ? "Criando..." : "Criar meta"}
      </Button>

      <FormError error={errorMessage} />
    </form>
  );
}

function GoalCard({ goal, onChange }) {
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const today = useToday()?.date ?? localDate.getTodayDateOnly();
  const yesterday = localDate.addDays(today, -1);
  const isCompleted = goal.status === "completed";
  const progressPercent = Math.round(
    (goal.pages_read / goal.total_pages) * 100,
  );

  async function updateGoal(changes) {
    setErrorMessage(null);
    const response = await readingGoalService.updateGoal(goal.id, changes);
    if (response.ok) {
      setIsAdjusting(false);
      await onChange();
    } else {
      setErrorMessage(await parseApiError(response));
    }
  }

  function handleAbandon() {
    if (window.confirm(`Desistir da meta de “${goal.title}”?`)) {
      updateGoal({ status: "abandoned" });
    }
  }

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-medium">{goal.title}</h3>
        <span className="shrink-0 text-sm text-muted-foreground">
          {goal.pages_per_day
            ? `${pluralize(goal.pages_per_day, "página", "páginas")} por dia`
            : `até ${formatShortDate(goal.deadline_date)}`}
        </span>
      </div>

      <div
        role="progressbar"
        aria-label="Progresso do livro"
        aria-valuenow={progressPercent}
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full bg-primary"
          style={{ width: `${progressPercent}%` }}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        {goal.pages_read} de {goal.total_pages} páginas
        {goal.pages_per_day &&
          !isCompleted &&
          `. Previsão de término: ${formatFullDate(goal.forecast_date)}`}
      </p>

      {isCompleted && <p className="font-medium">Livro terminado hoje!</p>}

      {goal.is_overdue && (
        <p className="text-sm">
          O prazo passou e faltam{" "}
          {pluralize(goal.total_pages - goal.pages_read, "página", "páginas")}.
          Escolha uma nova data ou quantas páginas ler por dia.
        </p>
      )}

      {goal.today && !goal.is_overdue && !isCompleted && (
        <p>
          {goal.today.confirmed ? "Meta de hoje cumprida: " : "Hoje: "}
          <strong>{describeTodayQuota(goal.today)}</strong>
        </p>
      )}

      {!goal.is_overdue && (
        <GoalLogForm
          key={today}
          goalId={goal.id}
          log={goal.today}
          logDate={today}
          label="Total de páginas lidas hoje"
          onSaved={onChange}
        />
      )}

      {goal.yesterday && !goal.yesterday.confirmed && !isCompleted && (
        <details>
          <summary className="min-h-10 cursor-pointer py-2 text-sm text-muted-foreground">
            Li ontem e esqueci de marcar
          </summary>
          <GoalLogForm
            key={yesterday}
            goalId={goal.id}
            log={goal.yesterday}
            logDate={yesterday}
            label="Total de páginas lidas ontem"
            onSaved={onChange}
          />
        </details>
      )}

      {!isCompleted &&
        (isAdjusting || goal.is_overdue ? (
          <AdjustGoalForm
            goal={goal}
            onSave={updateGoal}
            onCancel={goal.is_overdue ? null : () => setIsAdjusting(false)}
          />
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => setIsAdjusting(true)}>
              Ajustar meta
            </Button>
            <Button variant="ghost" onClick={handleAbandon}>
              Desistir
            </Button>
          </div>
        ))}

      {goal.is_overdue && (
        <Button variant="ghost" className="self-start" onClick={handleAbandon}>
          Desistir
        </Button>
      )}

      <FormError error={errorMessage} />
    </Card>
  );
}

function AdjustGoalForm({ goal, onSave, onCancel }) {
  const [plan, setPlan] = useState(() => getPlanValues(goal));
  const [isSaving, setIsSaving] = useState(false);
  const carriedPages = goal.today?.carried_pages ?? 0;

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSaving(true);
    await onSave(toPlanInput(plan));
    setIsSaving(false);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 border-t border-border pt-4"
    >
      <GoalPlanFields
        plan={plan}
        onChange={setPlan}
        totalPages={goal.total_pages}
        pagesRead={goal.pages_read}
        pagesReadToday={goal.today?.pages_read ?? 0}
      />
      {carriedPages > 0 && (
        <p className="text-sm text-muted-foreground">
          Ao salvar, o plano recomeça de hoje, sem acumular{" "}
          {pluralize(carriedPages, "página atrasada", "páginas atrasadas")}.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Salvando..." : "Salvar ajuste"}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  );
}

MetasPage.title = "Metas de leitura";
