import { useEffect, useRef, useState } from "react";
import { Quote } from "lucide-react";
import { Button } from "src/components/ui/button";
import studyService from "services/studyService.js";
import { useSubmit } from "hooks/useSubmit.js";

const MIN_LENGTH = 3;
const MAX_LENGTH = 2000;
// Tapping the button clears the selection first on some phones.
const HIDE_DELAY = 400;
const SAVED_MESSAGE_DURATION = 2500;

// Selecting a passage of the text inside offers to keep it as a quote.
export default function QuoteSelection({ author, source, children }) {
  const contentRef = useRef(null);
  const [selected, setSelected] = useState("");
  const [isSaved, setIsSaved] = useState(false);
  const { submit, isSaving, error } = useSubmit();

  useEffect(() => {
    let timeout;

    function handleSelection() {
      const selection = window.getSelection();
      const isInside =
        contentRef.current?.contains(selection?.anchorNode) &&
        contentRef.current?.contains(selection?.focusNode);
      const text = isInside ? selection.toString().trim() : "";

      clearTimeout(timeout);
      if (text.length >= MIN_LENGTH) {
        setIsSaved(false);
        setSelected(text);
      } else {
        timeout = setTimeout(() => setSelected(""), HIDE_DELAY);
      }
    }

    document.addEventListener("selectionchange", handleSelection);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("selectionchange", handleSelection);
    };
  }, []);

  useEffect(() => {
    if (!isSaved) return;
    const timeout = setTimeout(() => setIsSaved(false), SAVED_MESSAGE_DURATION);
    return () => clearTimeout(timeout);
  }, [isSaved]);

  async function handleSave() {
    const quote = { content: selected, author, source };
    if (await submit(() => studyService.createQuote(quote))) {
      window.getSelection()?.removeAllRanges();
      setSelected("");
      setIsSaved(true);
    }
  }

  const isTooLong = selected.length > MAX_LENGTH;

  return (
    <>
      <div ref={contentRef}>{children}</div>
      {(selected || isSaved || isSaving) && (
        <div
          role="status"
          className="fixed inset-x-0 bottom-6 z-40 mx-auto flex w-fit max-w-[90vw] items-center gap-3 rounded-full border border-border bg-card px-4 py-2 shadow-lg"
        >
          {isSaved ? (
            "Citação guardada"
          ) : isTooLong ? (
            "Trecho longo demais para uma citação"
          ) : (
            <>
              {error && <span className="text-sm">{error.message}</span>}
              <Button disabled={isSaving} onClick={handleSave}>
                <Quote /> Guardar citação
              </Button>
            </>
          )}
        </div>
      )}
    </>
  );
}
