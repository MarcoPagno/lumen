import { useState } from "react";
import Link from "next/link";
import { Button } from "src/components/ui/button";
import Card from "components/Card.jsx";
import FormError from "components/FormError.jsx";
import routineService from "services/routineService.js";
import localDate from "infra/date.js";
import { parseApiError } from "utils/api.js";
import { pluralize } from "utils/dates.js";

export default function ConfessionCard({ settings, date, onChange }) {
  const [error, setError] = useState(null);

  if (!settings.last_confession_date) {
    return (
      <Link
        href="/rotina#confissao"
        className="flex min-h-10 items-center text-sm text-muted-foreground underline underline-offset-4"
      >
        Criar um lembrete de confissão
      </Link>
    );
  }

  const days = localDate.diffInDays(settings.last_confession_date, date);
  if (days < settings.confession_interval_days) return null;

  async function handleConfessed() {
    const response = await routineService.updateSettings({
      last_confession_date: date,
    });
    if (response.ok) onChange();
    else setError(await parseApiError(response));
  }

  return (
    <Card>
      <h2 className="text-lg font-semibold">Hora de se confessar</h2>
      <p>
        Sua última confissão foi há {pluralize(days, "dia", "dias")}. Veja o
        horário da sua paróquia.
      </p>
      <Button
        variant="outline"
        className="self-start"
        onClick={handleConfessed}
      >
        Me confessei hoje
      </Button>
      <FormError error={error} />
    </Card>
  );
}
