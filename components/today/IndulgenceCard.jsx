import Link from "next/link";
import Card from "components/Card.jsx";
import indulgences from "models/indulgences.js";

export function IndulgenceList({ items }) {
  return items.map((item) => (
    <div key={item.key ?? item.title} className="flex flex-col gap-1">
      <h3 className="font-medium">{item.title}</h3>
      <p>{item.work}</p>
      <p className="text-sm text-muted-foreground">
        {item.for_the_dead && "Só pode ser aplicada aos falecidos. "}
        {item.prayer && (
          <>
            <Link href={`/oracoes#${item.prayer}`} className="underline">
              Ver a oração
            </Link>
            .{" "}
          </>
        )}
        Fonte: {item.source}.
      </p>
    </div>
  ));
}

export function IndulgenceConditions() {
  return (
    <ul className="flex flex-col gap-2">
      {indulgences.CONDITIONS.map((condition) => (
        <li key={condition.title}>
          <strong className="font-medium">{condition.title}.</strong>{" "}
          {condition.text}
        </li>
      ))}
    </ul>
  );
}

export default function IndulgenceCard({ day }) {
  if (day.indulgences.length === 0) return null;

  return (
    <Card data-liturgical={day.color} className="border-liturgical/40">
      <h2 className="text-lg font-semibold">Indulgência plenária hoje</h2>
      <IndulgenceList items={day.indulgences} />
      <details>
        <summary className="min-h-10 cursor-pointer py-2 font-medium">
          Condições para lucrar
        </summary>
        <IndulgenceConditions />
      </details>
    </Card>
  );
}
