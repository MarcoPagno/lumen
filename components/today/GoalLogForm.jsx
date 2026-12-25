import { useId, useState } from "react";
import { Button } from "src/components/ui/button";
import { Input } from "src/components/ui/input";
import { Label } from "src/components/ui/label";
import FormError from "components/FormError.jsx";
import readingGoalService from "services/readingGoalService.js";
import { parseApiError } from "utils/api.js";

// Give it a `key` with the day, so an input left open past midnight doesn't
// log yesterday's pages again.
export default function GoalLogForm({ goalId, log, logDate, label, onSaved }) {
  const id = useId();
  const [pagesRead, setPagesRead] = useState(
    log?.pages_read ? String(log.pages_read) : "",
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);

  async function save(pages) {
    setIsSaving(true);
    setError(null);
    try {
      const response = await readingGoalService.logProgress(
        goalId,
        pages,
        logDate,
      );
      if (response.ok) {
        setPagesRead(String(pages));
        await onSaved();
      } else {
        setError(await parseApiError(response));
      }
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        save(Number(pagesRead));
      }}
    >
      <Label htmlFor={id}>{label}</Label>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min="0"
          className="w-24"
          value={pagesRead}
          placeholder="0"
          onChange={(event) => setPagesRead(event.target.value)}
          required
        />
        <Button type="submit" variant="outline" disabled={isSaving}>
          Salvar total
        </Button>
        {log && !log.confirmed && log.target_pages > 0 && (
          <Button
            type="button"
            disabled={isSaving}
            onClick={() => save(log.target_pages)}
          >
            Li as {log.target_pages}
          </Button>
        )}
      </div>
      <FormError error={error} />
    </form>
  );
}
