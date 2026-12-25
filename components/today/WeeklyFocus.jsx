import { useState } from "react";
import { Button } from "src/components/ui/button";
import { Input } from "src/components/ui/input";
import { Label } from "src/components/ui/label";
import Card from "components/Card.jsx";
import FormError from "components/FormError.jsx";
import routineService from "services/routineService.js";
import { parseApiError } from "utils/api.js";

export default function WeeklyFocus({ settings, onChange }) {
  const [isEditing, setIsEditing] = useState(false);
  const [focus, setFocus] = useState("");
  const [cue, setCue] = useState("");
  const [error, setError] = useState(null);

  function startEditing() {
    setFocus(settings.weekly_focus ?? "");
    setCue(settings.weekly_focus_cue ?? "");
    setIsEditing(true);
  }

  async function save(values) {
    const response = await routineService.updateSettings(values);
    if (response.ok) {
      setIsEditing(false);
      setError(null);
      onChange();
    } else {
      setError(await parseApiError(response));
    }
  }

  if (isEditing) {
    return (
      <Card>
        <h2 className="text-lg font-semibold">Luta da semana</h2>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            save({ weekly_focus: focus, weekly_focus_cue: cue });
          }}
        >
          <div className="flex flex-col gap-1">
            <Label htmlFor="weekly-focus">Uma virtude ou um defeito</Label>
            <Input
              id="weekly-focus"
              value={focus}
              maxLength={300}
              placeholder="Paciência em casa"
              onChange={(event) => setFocus(event.target.value)}
              required
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="weekly-focus-cue">Quando acontecer…, eu vou…</Label>
            <Input
              id="weekly-focus-cue"
              value={cue}
              maxLength={300}
              placeholder="Quando me interromperem, respiro antes de responder"
              onChange={(event) => setCue(event.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit">Salvar</Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setIsEditing(false)}
            >
              Cancelar
            </Button>
          </div>
          <FormError error={error} />
        </form>
      </Card>
    );
  }

  const isCurrent = settings.is_weekly_focus_current;

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-semibold">Luta da semana</h2>
        <Button variant="ghost" onClick={startEditing}>
          {isCurrent ? "Mudar" : "Escolher"}
        </Button>
      </div>
      {isCurrent ? (
        <div>
          <p className="font-medium">{settings.weekly_focus}</p>
          {settings.weekly_focus_cue && (
            <p className="text-muted-foreground">{settings.weekly_focus_cue}</p>
          )}
        </div>
      ) : (
        <p className="text-muted-foreground">
          {settings.weekly_focus
            ? `Semana nova. A última foi “${settings.weekly_focus}”.`
            : "Um só ponto para lutar esta semana, com um plano concreto."}
        </p>
      )}
    </Card>
  );
}
