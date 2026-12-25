import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "src/components/ui/button";

// Goes right after a text: seeing it means the end was reached, and marks the
// text as read by itself. Sooner than `minSeconds` is scrolling, not reading.
export default function ReadingEnd({
  isRead,
  canUndo = true,
  minSeconds = 60,
  question,
  doneLabel,
  onSave,
  children,
}) {
  const [isAtEnd, setIsAtEnd] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const endRef = useRef(null);
  const openedAt = useRef(null);
  // Marks by itself only once, so that undoing it is respected.
  const isSettled = useRef(false);

  useEffect(() => {
    openedAt.current = Date.now();
    const observer = new IntersectionObserver(([entry]) =>
      setIsAtEnd(entry.isIntersecting),
    );
    observer.observe(endRef.current);
    return () => observer.disconnect();
  }, []);

  async function save(value) {
    isSettled.current = true;
    setIsSaving(true);
    setHasFailed(!(await onSave(value)));
    setIsSaving(false);
  }

  useEffect(() => {
    if (!isAtEnd || isRead || isSettled.current) return;
    const elapsed = Date.now() - openedAt.current;
    const timeout = setTimeout(
      () => save(true),
      Math.max(0, minSeconds * 1000 - elapsed),
    );
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAtEnd, isRead]);

  return (
    <div
      ref={endRef}
      className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4"
    >
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        {isRead ? (
          <>
            <span className="flex items-center gap-2 font-medium">
              <Check aria-hidden="true" className="size-5 text-primary" />
              {doneLabel}
            </span>
            {canUndo && (
              <Button
                variant="ghost"
                disabled={isSaving}
                onClick={() => save(false)}
              >
                Desmarcar
              </Button>
            )}
          </>
        ) : (
          <>
            <span>{question}</span>
            <Button disabled={isSaving} onClick={() => save(true)}>
              Já li
            </Button>
          </>
        )}
      </div>
      {hasFailed && (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível salvar. Tente de novo.
        </p>
      )}
      {children}
    </div>
  );
}
