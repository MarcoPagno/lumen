import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { ChevronRight, Plus } from "lucide-react";
import { Button } from "src/components/ui/button";
import { Input } from "src/components/ui/input";
import Card, { LoadError } from "components/Card.jsx";
import DiaryForm from "components/DiaryForm.jsx";
import FormError from "components/FormError.jsx";
import CheckRow from "components/today/CheckRow.jsx";
import GoalLogForm from "components/today/GoalLogForm.jsx";
import seasonModel from "models/season.js";
import routineService from "services/routineService.js";
import { parseApiError } from "utils/api.js";
import { fetchAPI } from "utils/fetcher.js";
import { pluralize } from "utils/dates.js";
import { describeTodayQuota } from "utils/readingGoals.js";
import { adaptItem } from "utils/liturgy.js";

const PERIOD_LABELS = {
  morning: "Manhã",
  afternoon: "Tarde",
  evening: "Noite",
  anytime: "Qualquer hora",
};

const REVIEW_LABELS = {
  initial_study: "Novo",
  daily: "Diária",
  weekly: "Semanal",
  monthly: "Mensal",
};

function getCurrentPeriod(hour) {
  if (hour < 12) return "morning";
  return hour < 18 ? "afternoon" : "evening";
}

export default function DayPlan({
  routine,
  goals = [],
  today,
  onToggle,
  onChange,
}) {
  const [error, setError] = useState(null);
  const overdueGoals = goals.filter((goal) => goal.is_overdue);
  const items = routine.items.map((item) => adaptItem(item, today.date));
  const doneCount = items.filter((item) => item.is_done).length;
  const currentPeriod = getCurrentPeriod(today.hour);

  const otherPeriods = ["morning", "afternoon", "evening"].filter(
    (period) => period !== currentPeriod,
  );

  async function toggleLightDay() {
    const response = await routineService.updateSettings({
      is_light_day: !routine.is_light_day,
    });
    setError(response.ok ? null : await parseApiError(response));
    onChange();
  }

  function renderItems(period) {
    return items
      .filter((item) => item.period === period)
      .map((item) => (
        <PlanItem
          key={item.id}
          item={item}
          goals={goals}
          date={today.date}
          onToggle={() => onToggle(item)}
          onChange={onChange}
        />
      ));
  }

  return (
    <Card className="gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Seu dia</h2>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {items.length > 0 && doneCount === items.length
              ? "Seu plano de hoje está completo. Deo gratias."
              : `${doneCount} de ${items.length}`}
          </p>
        </div>
        <Button asChild variant="ghost">
          <Link href="/rotina">Editar</Link>
        </Button>
      </div>

      <PlanGroup title={`Agora: ${PERIOD_LABELS[currentPeriod].toLowerCase()}`}>
        {renderItems(currentPeriod)}
      </PlanGroup>
      <PlanGroup title={PERIOD_LABELS.anytime}>
        {renderItems("anytime")}
      </PlanGroup>
      {otherPeriods.map((period) => (
        <PlanGroup key={period} title={PERIOD_LABELS[period]}>
          {renderItems(period)}
        </PlanGroup>
      ))}

      {overdueGoals.map((goal) => (
        <p key={goal.id}>
          O prazo de {goal.title} passou.{" "}
          <Link href="/metas" className="font-medium underline">
            Ajustar meta
          </Link>
        </p>
      ))}

      <QuickAdd date={today.date} onAdded={onChange} />

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <p className="text-sm text-muted-foreground">
          {routine.is_light_day
            ? "Dia difícil: só o essencial, sem penitências."
            : "Dia corrido ou doente?"}
        </p>
        <Button
          variant="outline"
          aria-pressed={routine.is_light_day}
          onClick={toggleLightDay}
        >
          {routine.is_light_day ? "Voltar ao plano" : "Só o essencial"}
        </Button>
      </div>
      <FormError error={error} />
    </Card>
  );
}

function PlanGroup({ title, children }) {
  if (children.length === 0) return null;

  return (
    <div>
      <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
      <ul className="flex flex-col">{children}</ul>
    </div>
  );
}

const PANELS = {
  reading_goal: ReadingGoalPanel,
  diary: DiaryPanel,
  study_review: ReviewPanel,
};

function PlanItem({ item, goals, date, onToggle, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const Panel = PANELS[item.auto_source];

  if (Panel) {
    return (
      <CheckRow
        title={item.title}
        detail={
          (item.auto_source === "reading_goal" && describeQuota(goals)) ||
          item.cue ||
          "Toque para abrir; marca sozinho"
        }
        isDone={item.is_done}
        isExpanded={isOpen}
        onExpand={() => setIsOpen(!isOpen)}
      >
        <Panel goals={goals} date={date} onChange={onChange} />
      </CheckRow>
    );
  }

  if (item.auto_source) {
    return (
      <CheckRow
        title={item.title}
        detail={item.cue ?? "Marca sozinho ao terminar"}
        isDone={item.is_done}
        href={item.link}
      />
    );
  }

  return (
    <CheckRow
      title={item.title}
      detail={item.cue}
      tag={seasonModel.getName(item.season)}
      isDone={item.is_done}
      onToggle={onToggle}
    >
      {item.link && (
        <Button asChild variant="ghost" size="icon-lg" className="mt-1">
          <Link href={item.link} aria-label={`Abrir ${item.title}`}>
            <ChevronRight />
          </Link>
        </Button>
      )}
    </CheckRow>
  );
}

function hasQuota(goal) {
  return goal.today?.target_pages > 0;
}

function describeQuota(goals) {
  return goals
    .filter(hasQuota)
    .map(
      (goal) =>
        `${pluralize(goal.today.target_pages, "página", "páginas")} de ${goal.title}`,
    )
    .join("; ");
}

function ReadingGoalPanel({ goals, date, onChange }) {
  const { data, error } = useSWR("/api/v1/reading-goals", fetchAPI);
  if (error && !data) return <LoadError onRetry={onChange} />;

  return (
    <div className="flex flex-col gap-4">
      {goals.filter(hasQuota).map((goal) => (
        <div key={goal.id} className="flex flex-col gap-2">
          <p>
            <strong className="font-medium">{goal.title}</strong>: hoje,{" "}
            {describeTodayQuota(goal.today)}
          </p>
          <GoalLogForm
            key={`${goal.id}-${date}`}
            goalId={goal.id}
            log={goal.today}
            logDate={date}
            label="Total de páginas lidas hoje"
            onSaved={onChange}
          />
        </div>
      ))}
      <Link href="/metas" className="text-sm underline">
        Ver ou ajustar minhas metas
      </Link>
    </div>
  );
}

function DiaryPanel({ onChange }) {
  return (
    <div className="flex flex-col gap-2">
      <DiaryForm placeholder="Como foi o dia?" onSaved={onChange} />
      <Link href="/diario" className="text-sm underline">
        Ver anotações
      </Link>
    </div>
  );
}

function ReviewPanel() {
  const { data, error, mutate } = useSWR("/api/v1/topics/queue", fetchAPI);
  if (error && !data) return <LoadError onRetry={mutate} />;

  return (
    <ul className="flex flex-col gap-2">
      {(data?.queue ?? []).map((review) => (
        <li key={review.review_id}>
          <Link
            href={`/temas/${review.topic_id}/revisar`}
            className="flex min-h-12 items-center justify-between gap-3 rounded-xl bg-muted px-4 py-2 hover:bg-muted/70"
          >
            {review.title}
            <span className="shrink-0 text-sm text-muted-foreground">
              {REVIEW_LABELS[review.type]}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function QuickAdd({ date, onAdded }) {
  const [title, setTitle] = useState("");
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    const response = await routineService.createItem({ title, due_date: date });
    setError(response.ok ? null : await parseApiError(response));
    if (response.ok) {
      setTitle("");
      onAdded();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-1">
      <div className="flex gap-2">
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          aria-label="Nova tarefa para hoje"
          placeholder="Adicionar algo para hoje"
          minLength={2}
          maxLength={200}
          required
        />
        <Button type="submit" size="icon" aria-label="Adicionar">
          <Plus />
        </Button>
      </div>
      <FormError error={error} />
    </form>
  );
}
