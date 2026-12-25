import { useState } from "react";
import Link from "next/link";
import { Button } from "src/components/ui/button";
import Card from "components/Card.jsx";
import FormError from "components/FormError.jsx";
import localDate from "infra/date.js";
import penanceService from "services/penanceService.js";
import routineService from "services/routineService.js";
import { parseApiError } from "utils/api.js";

export default function PenanceCard({ penance, onChange }) {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);

  const yesterday = localDate.addDays(localDate.getTodayDateOnly(), -1);
  const isFromYesterday = penance.assigned_date === yesterday;

  async function send(request) {
    setIsSaving(true);
    setError(null);
    try {
      const response = await request;
      if (response.ok) await onChange();
      else setError(await parseApiError(response));
    } finally {
      setIsSaving(false);
    }
  }

  function update(status) {
    return send(penanceService.updatePenance(penance.id, status));
  }

  function correctYesterday() {
    return send(
      routineService.setCheck({
        item_id: penance.source_id,
        is_done: true,
        date: yesterday,
      }),
    );
  }

  return (
    <Card as="article">
      <div className="flex flex-col gap-1">
        <p className="font-medium">{penance.description}</p>
        {penance.reason && (
          <p className="text-sm text-muted-foreground">{penance.reason}</p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button disabled={isSaving} onClick={() => update("done")}>
          Cumpri
        </Button>
        <Button
          variant="outline"
          disabled={isSaving}
          onClick={() => update("swap")}
        >
          Trocar
        </Button>
        <Button
          variant="ghost"
          disabled={isSaving}
          onClick={() => update("dismissed")}
        >
          Dispensar
        </Button>
        {isFromYesterday && penance.source === "routine_item" && (
          <Button
            variant="ghost"
            disabled={isSaving}
            onClick={correctYesterday}
          >
            Eu fiz, esqueci de marcar
          </Button>
        )}
        {isFromYesterday && penance.source === "reading_goal" && (
          <Button asChild variant="ghost">
            <Link href="/metas">Eu li, esqueci de marcar</Link>
          </Button>
        )}
      </div>
      <FormError error={error} />
    </Card>
  );
}
