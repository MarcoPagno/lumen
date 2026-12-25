import { useEffect, useState } from "react";
import useSWR from "swr";
import { Button } from "src/components/ui/button";
import { Input } from "src/components/ui/input";
import { Label } from "src/components/ui/label";
import Card, { LoadError } from "components/Card.jsx";
import FormError from "components/FormError.jsx";
import localDate from "infra/date.js";
import routineService from "services/routineService.js";
import { parseApiError } from "utils/api.js";
import { fetchAPI } from "utils/fetcher.js";

export default function ConfessionSettings() {
  const { data, error, mutate } = useSWR("/api/v1/routine", fetchAPI);
  const [isSaved, setIsSaved] = useState(false);

  if (error && !data) return <LoadError onRetry={mutate} />;
  if (!data) return null;

  // The key starts the form over when the date changes elsewhere, so that an
  // old one is never saved back.
  const { last_confession_date, confession_interval_days } = data.settings;
  return (
    <ConfessionForm
      key={`${last_confession_date}-${confession_interval_days}`}
      settings={data.settings}
      isSaved={isSaved}
      onSaved={() => {
        setIsSaved(true);
        mutate();
      }}
    />
  );
}

function ConfessionForm({ settings, isSaved, onSaved }) {
  const [date, setDate] = useState(settings.last_confession_date ?? "");
  const [interval, setInterval] = useState(settings.confession_interval_days);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (window.location.hash === "#confissao") {
      document.getElementById("confissao")?.scrollIntoView();
    }
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    const response = await routineService.updateSettings({
      last_confession_date: date || null,
      confession_interval_days: Number(interval),
    });
    setError(response.ok ? null : await parseApiError(response));
    if (response.ok) onSaved();
  }

  return (
    <Card id="confissao" className="scroll-mt-20">
      <h2 className="font-medium">Lembrete de confissão</h2>
      <p className="text-sm text-muted-foreground">
        O app guarda só a data, nunca o conteúdo.
      </p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor="confession-date">Última confissão</Label>
            <Input
              id="confession-date"
              type="date"
              className="w-44"
              max={localDate.getTodayDateOnly()}
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="confession-interval">
              Lembrar depois de (dias)
            </Label>
            <Input
              id="confession-interval"
              type="number"
              className="w-28"
              min="1"
              max="365"
              value={interval}
              onChange={(event) => setInterval(event.target.value)}
              required
            />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button type="submit" variant="outline">
            Salvar
          </Button>
          {isSaved && !error && (
            <span role="status" className="text-sm text-muted-foreground">
              Salvo.
            </span>
          )}
        </div>
        <FormError error={error} />
      </form>
    </Card>
  );
}
