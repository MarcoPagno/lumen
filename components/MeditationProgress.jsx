import ReadingEnd from "components/ReadingEnd.jsx";
import { useMeditationItem } from "hooks/useMeditationItem.js";

export default function MeditationProgress({ date }) {
  const { item, setRead } = useMeditationItem(date);
  if (!item) return null;

  return (
    <ReadingEnd
      isRead={item.is_done}
      question="Terminou a meditação de hoje?"
      doneLabel="Lida e marcada na sua rotina"
      onSave={setRead}
    />
  );
}
