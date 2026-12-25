import Card from "components/Card.jsx";
import CheckRow from "components/today/CheckRow.jsx";

export default function ChurchToday({ day, checks, onToggle }) {
  if (day.obligations.length === 0 && day.notes.length === 0) return null;

  return (
    <Card data-liturgical={day.color} className="border-liturgical/40">
      <h2 className="text-lg font-semibold">A Igreja pede hoje</h2>
      {day.obligations.length > 0 && (
        <ul className="flex flex-col">
          {day.obligations.map((obligation) => (
            <CheckRow
              key={obligation.key}
              isLiturgical
              title={obligation.title}
              detail={obligation.detail}
              isDone={checks?.includes(obligation.key) ?? false}
              onToggle={
                onToggle &&
                (() =>
                  onToggle(obligation.key, !checks.includes(obligation.key)))
              }
            />
          ))}
        </ul>
      )}
      {day.notes.map((note) => (
        <p key={note}>{note}</p>
      ))}
      {day.obligations.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Doença ou outro motivo sério dispensa. Na dúvida, fale com seu pároco.
        </p>
      )}
    </Card>
  );
}
