import { useState } from "react";
import useSWR from "swr";
import { Plus } from "lucide-react";
import { Button } from "src/components/ui/button";
import { Input } from "src/components/ui/input";
import { Label } from "src/components/ui/label";
import Card, { LoadError } from "components/Card.jsx";
import FormError from "components/FormError.jsx";
import GoalLogForm from "components/today/GoalLogForm.jsx";
import localDate from "infra/date.js";
import readingGoalService from "services/readingGoalService.js";
import { parseApiError } from "utils/api.js";
import { useToday } from "hooks/useToday.js";
import { useForm } from "hooks/useForm.js";
import { fetchAPI } from "utils/fetcher.js";
import { formatShortDate, pluralize } from "utils/dates.js";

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
  } = useForm({ title: "", total_pages: "", deadline_date: "" });

  async function handleSubmit(event) {
    event.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const response = await readingGoalService.createGoal({
        title: formData.title,
        total_pages: Number(formData.total_pages),
        deadline_date: formData.deadline_date,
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

      <div className="flex flex-col gap-1">
        <Label htmlFor="deadline_date">Ler até</Label>
        <Input
          id="deadline_date"
          name="deadline_date"
          type="date"
          value={formData.deadline_date}
          onChange={handleChange}
          required
        />
      </div>

      <Button type="submit" disabled={isLoading}>
        {isLoading ? "Criando..." : "Criar meta"}
      </Button>

      <FormError error={errorMessage} />
    </form>
  );
}

function GoalCard({ goal, onChange }) {
  const [isChangingDeadline, setIsChangingDeadline] = useState(false);
  const [deadline, setDeadline] = useState("");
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
      setIsChangingDeadline(false);
      onChange();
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
          até {formatShortDate(goal.deadline_date)}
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
      </p>

      {isCompleted && <p className="font-medium">Livro terminado hoje!</p>}

      {goal.is_overdue && (
        <p className="text-sm">
          O prazo passou e faltam{" "}
          {pluralize(goal.total_pages - goal.pages_read, "página", "páginas")}.
          Escolha uma nova data para recalcular a meta de cada dia.
        </p>
      )}

      {goal.today && !goal.is_overdue && !isCompleted && (
        <p>
          {goal.today.confirmed ? "Meta de hoje cumprida: " : "Hoje: "}
          <strong>
            {pluralize(goal.today.target_pages, "página", "páginas")}
          </strong>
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

      {!isCompleted && (
        <div className="flex flex-wrap items-center gap-2">
          {isChangingDeadline || goal.is_overdue ? (
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                updateGoal({ deadline_date: deadline });
              }}
            >
              <Input
                type="date"
                aria-label="Novo prazo"
                className="w-44"
                min={today}
                value={deadline}
                onChange={(event) => setDeadline(event.target.value)}
                required
              />
              <Button type="submit">Salvar prazo</Button>
            </form>
          ) : (
            <Button
              variant="ghost"
              onClick={() => {
                setDeadline(goal.deadline_date);
                setIsChangingDeadline(true);
              }}
            >
              Mudar prazo
            </Button>
          )}
          <Button variant="ghost" onClick={handleAbandon}>
            Desistir
          </Button>
        </div>
      )}

      <FormError error={errorMessage} />
    </Card>
  );
}

MetasPage.title = "Metas de leitura";
