import { useId } from "react";
import { cn } from "#lib/utils";
import { Button } from "src/components/ui/button";
import { Input } from "src/components/ui/input";
import { Label } from "src/components/ui/label";
import { useToday } from "hooks/useToday.js";
import localDate from "infra/date.js";
import { describePlan, MISSED_DAY_OPTIONS } from "utils/readingGoals.js";

const PACE_OPTIONS = [
  { value: "pages", label: "Páginas por dia" },
  { value: "deadline", label: "Data para terminar" },
];

export default function GoalPlanFields({
  plan,
  onChange,
  totalPages,
  pagesRead = 0,
  pagesReadToday = 0,
}) {
  const id = useId();
  const today = useToday()?.date ?? localDate.getTodayDateOnly();
  const summary = describePlan({
    plan,
    totalPages,
    pagesRead,
    pagesReadToday,
    date: today,
  });
  const set = (key, value) => onChange({ ...plan, [key]: value });

  return (
    <>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">
          Como você quer planejar?
        </legend>
        <div className="flex flex-wrap gap-2">
          {PACE_OPTIONS.map(({ value, label }) => (
            <Button
              key={value}
              type="button"
              variant={plan.pace === value ? "default" : "outline"}
              aria-pressed={plan.pace === value}
              onClick={() => set("pace", value)}
            >
              {label}
            </Button>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1">
        {plan.pace === "pages" ? (
          <>
            <Label htmlFor={`${id}-pages`}>Quantas páginas por dia</Label>
            <Input
              id={`${id}-pages`}
              type="number"
              inputMode="numeric"
              className="w-28"
              min="1"
              max={totalPages || undefined}
              value={plan.pages_per_day}
              onChange={(event) => set("pages_per_day", event.target.value)}
              required
            />
          </>
        ) : (
          <>
            <Label htmlFor={`${id}-deadline`}>Ler até</Label>
            <Input
              id={`${id}-deadline`}
              type="date"
              className="w-44"
              min={today}
              value={plan.deadline_date}
              onChange={(event) => set("deadline_date", event.target.value)}
              required
            />
          </>
        )}
        <p aria-live="polite" className="min-h-6 font-medium">
          {summary}
        </p>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">
          Se você perder um dia
        </legend>
        <div className="flex flex-col gap-2">
          {MISSED_DAY_OPTIONS.map(({ value, label, details }) => (
            <label
              key={value}
              className={cn(
                "flex cursor-pointer gap-3 rounded-xl border border-border p-3",
                plan.missed_day_policy === value &&
                  "border-primary bg-primary/5",
              )}
            >
              <input
                type="radio"
                name="missed_day_policy"
                className="mt-1 size-4 shrink-0 accent-primary"
                value={value}
                checked={plan.missed_day_policy === value}
                onChange={() => set("missed_day_policy", value)}
              />
              <span>
                <span className="block font-medium">{label}</span>
                <span className="block text-sm text-muted-foreground">
                  {details[plan.pace]}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
