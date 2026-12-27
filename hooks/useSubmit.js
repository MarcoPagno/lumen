import { useState } from "react";
import { parseApiError } from "utils/api.js";

// Runs a request, keeping whether it is under way and why it failed. Returns
// the parsed answer (`true` when there is no body), or `null` on failure.
export function useSubmit() {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);

  async function submit(request) {
    setIsSaving(true);
    setError(null);
    try {
      const response = await request();
      if (!response.ok) {
        setError(await parseApiError(response));
        return null;
      }
      return response.status === 204 ? true : await response.json();
    } finally {
      setIsSaving(false);
    }
  }

  return { submit, isSaving, error };
}
