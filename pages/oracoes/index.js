import Card from "components/Card.jsx";
import { useToday } from "hooks/useToday.js";
import localDate from "infra/date.js";
import { EXAMEN_STEPS, PRAYERS, getMysteries } from "utils/prayers.js";

export default function OracoesPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Orações</h1>

      <nav aria-label="Orações" className="flex flex-wrap gap-2">
        {[
          ...PRAYERS,
          { slug: "terco", title: "Mistérios do terço" },
          { slug: "exame", title: "Exame de consciência" },
        ].map((prayer) => (
          <a
            key={prayer.slug}
            href={`#${prayer.slug}`}
            className="flex min-h-10 items-center rounded-full bg-muted px-4 text-sm hover:bg-muted/70"
          >
            {prayer.title}
          </a>
        ))}
      </nav>

      <Card id="exame" className="scroll-mt-20">
        <h2 className="text-lg font-semibold">Exame de consciência</h2>
        <p className="text-sm text-muted-foreground">
          Três minutos bastam. É uma conversa com Deus, não uma nota do dia.
        </p>
        <ol className="flex list-decimal flex-col gap-3 pl-5">
          {EXAMEN_STEPS.map((step) => (
            <li key={step.title}>
              <strong className="font-medium">{step.title}.</strong> {step.text}
            </li>
          ))}
        </ol>
      </Card>

      {PRAYERS.map((prayer) => (
        <Card key={prayer.slug} id={prayer.slug} className="scroll-mt-20">
          <h2 className="text-lg font-semibold">{prayer.title}</h2>
          {prayer.note && (
            <p className="text-sm text-muted-foreground">{prayer.note}</p>
          )}
          <div className="flex flex-col gap-3 font-serif text-lg leading-relaxed">
            {prayer.lines.map((line, index) =>
              typeof line === "string" ? (
                <p key={index}>{line}</p>
              ) : (
                <p key={index}>
                  {line.v}
                  <br />
                  <strong className="font-semibold">{line.r}</strong>
                </p>
              ),
            )}
          </div>
        </Card>
      ))}

      <TodayMysteries />
    </div>
  );
}

function TodayMysteries() {
  const today = useToday();
  if (!today) return <div id="terco" />;

  const mysteries = getMysteries(localDate.getWeekday(today.date));

  return (
    <Card id="terco" className="scroll-mt-20">
      <h2 className="text-lg font-semibold">Terço de hoje</h2>
      <p className="text-sm text-muted-foreground">{mysteries.name}</p>
      <ol className="flex list-decimal flex-col gap-2 pl-5">
        {mysteries.list.map((mystery) => (
          <li key={mystery}>{mystery}</li>
        ))}
      </ol>
    </Card>
  );
}

OracoesPage.title = "Orações";
OracoesPage.isPublic = true;
