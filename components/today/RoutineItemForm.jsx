import { useId, useState } from "react";
import { Button } from "src/components/ui/button";
import { Input } from "src/components/ui/input";
import { Label } from "src/components/ui/label";
import FormError from "components/FormError.jsx";
import routineService from "services/routineService.js";
import { parseApiError } from "utils/api.js";
import { WEEKDAY_INITIALS, WEEKDAY_NAMES } from "utils/dates.js";

const PERIOD_OPTIONS = [
  { value: "morning", label: "Manhã" },
  { value: "afternoon", label: "Tarde" },
  { value: "evening", label: "Noite" },
  { value: "anytime", label: "Qualquer hora" },
];

export default function RoutineItemForm({ item, season, onSaved, onCancel }) {
  const isAlwaysWeekly = Boolean(season || item?.season || item?.auto_source);
  const id = useId();
  const [values, setValues] = useState({
    title: item?.title ?? "",
    cue: item?.cue ?? "",
    period: item?.period ?? "anytime",
    weekdays: item?.weekdays ?? [0, 1, 2, 3, 4, 5, 6],
    due_date: item?.due_date ?? "",
    is_essential: item?.is_essential ?? false,
    penance_on_miss: item?.penance_on_miss ?? false,
  });
  const [isOneOff, setIsOneOff] = useState(Boolean(item?.due_date));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);

  function set(key, value) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function toggleWeekday(day) {
    set(
      "weekdays",
      values.weekdays.includes(day)
        ? values.weekdays.filter((current) => current !== day)
        : [...values.weekdays, day],
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSaving(true);
    setError(null);
    const body = {
      ...values,
      cue: values.cue || null,
      due_date: isOneOff ? values.due_date : null,
    };
    try {
      const response = item
        ? await routineService.updateItem(item.id, body)
        : await routineService.createItem({ ...body, season: season?.key });
      if (response.ok) onSaved();
      else setError(await parseApiError(response));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-title`}>O que fazer</Label>
        <Input
          id={`${id}-title`}
          value={values.title}
          onChange={(event) => set("title", event.target.value)}
          required
        />
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-cue`}>Quando exatamente (opcional)</Label>
        <Input
          id={`${id}-cue`}
          value={values.cue}
          onChange={(event) => set("cue", event.target.value)}
          placeholder="Depois do café, antes de sair"
        />
        <p className="text-sm text-muted-foreground">
          Ligar a algo que você já faz ajuda o hábito a pegar.
        </p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Período</legend>
        <div className="flex flex-wrap gap-2">
          {PERIOD_OPTIONS.map((option) => (
            <Button
              key={option.value}
              type="button"
              variant={values.period === option.value ? "default" : "outline"}
              aria-pressed={values.period === option.value}
              onClick={() => set("period", option.value)}
            >
              {option.label}
            </Button>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Dias</legend>
        {!isAlwaysWeekly && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={isOneOff ? "outline" : "default"}
              aria-pressed={!isOneOff}
              onClick={() => setIsOneOff(false)}
            >
              Toda semana
            </Button>
            <Button
              type="button"
              variant={isOneOff ? "default" : "outline"}
              aria-pressed={isOneOff}
              onClick={() => setIsOneOff(true)}
            >
              Só uma vez
            </Button>
          </div>
        )}
        {isOneOff ? (
          <Input
            type="date"
            aria-label="Data"
            value={values.due_date}
            onChange={(event) => set("due_date", event.target.value)}
            required
          />
        ) : (
          <div className="flex gap-1">
            {WEEKDAY_INITIALS.map((initial, day) => (
              <Button
                key={WEEKDAY_NAMES[day]}
                type="button"
                size="icon-lg"
                variant={values.weekdays.includes(day) ? "default" : "outline"}
                aria-pressed={values.weekdays.includes(day)}
                aria-label={WEEKDAY_NAMES[day]}
                onClick={() => toggleWeekday(day)}
              >
                {initial}
              </Button>
            ))}
          </div>
        )}
      </fieldset>

      <CheckboxField
        checked={values.is_essential}
        onChange={(checked) => set("is_essential", checked)}
        label="Essencial"
        hint="Continua na lista mesmo quando você ativar um dia difícil."
      />
      {!item?.auto_source && (
        <CheckboxField
          checked={values.penance_on_miss}
          onChange={(checked) => set("penance_on_miss", checked)}
          label="Se eu falhar, quero uma penitência"
          hint="No dia seguinte o app propõe uma. Você pode trocar ou dispensar."
        />
      )}

      <div className="flex gap-2">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Salvando..." : "Salvar"}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
      <FormError error={error} />
    </form>
  );
}

function CheckboxField({ checked, onChange, label, hint }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        className="mt-1 size-5 shrink-0 accent-primary"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        <span className="font-medium">{label}</span>
        <span className="block text-sm text-muted-foreground">{hint}</span>
      </span>
    </label>
  );
}
