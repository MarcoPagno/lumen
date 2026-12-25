import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "src/components/ui/button";
import { useMeditationItem } from "hooks/useMeditationItem.js";

// Reaching the end sooner than this is scrolling, not reading.
const MIN_READING_TIME = 60 * 1000;

// Goes right after the text: seeing it means the end was reached.
export default function MeditationProgress({ date }) {
  const { item, setRead } = useMeditationItem(date);
  const [isAtEnd, setIsAtEnd] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const endRef = useRef(null);
  const openedAt = useRef(null);
  // Ticks by itself only once, so that undoing it is respected.
  const isSettled = useRef(false);

  const isInRoutine = Boolean(item);
  const isRead = Boolean(item?.is_done);

  useEffect(() => {
    openedAt.current = Date.now();
  }, []);

  useEffect(() => {
    if (!isInRoutine) return;
    const observer = new IntersectionObserver(([entry]) =>
      setIsAtEnd(entry.isIntersecting),
    );
    observer.observe(endRef.current);
    return () => observer.disconnect();
  }, [isInRoutine]);

  async function save(value) {
    isSettled.current = true;
    setHasFailed(!(await setRead(value)));
  }

  useEffect(() => {
    if (!isAtEnd || isRead || isSettled.current) return;
    const elapsed = Date.now() - openedAt.current;
    const timeout = setTimeout(
      () => save(true),
      Math.max(0, MIN_READING_TIME - elapsed),
    );
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAtEnd, isRead]);

  if (!isInRoutine) return null;

  return (
    <div
      ref={endRef}
      className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4"
    >
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        {isRead ? (
          <>
            <span className="flex items-center gap-2 font-medium">
              <Check aria-hidden="true" className="size-5 text-primary" />
              Lida e marcada na sua rotina
            </span>
            <Button variant="ghost" onClick={() => save(false)}>
              Desmarcar
            </Button>
          </>
        ) : (
          <>
            <span>Terminou a meditação de hoje?</span>
            <Button onClick={() => save(true)}>Já li</Button>
          </>
        )}
      </div>
      {hasFailed && (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível salvar. Tente de novo.
        </p>
      )}
    </div>
  );
}
