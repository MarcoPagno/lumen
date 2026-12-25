import Link from "next/link";
import { useRouter } from "next/router";
import { LoadError } from "components/Card.jsx";
import PassageText from "components/PassageText.jsx";
import { usePassage } from "hooks/usePassage.js";
import { useToday } from "hooks/useToday.js";

export default function LeituraEspiritualPage() {
  const { query, isReady } = useRouter();
  const today = useToday();
  const { passage, error, retry, setRead } = usePassage(
    isReady ? query.slug : null,
    today?.date,
    query.trecho,
  );

  if (error && !passage) return <LoadError onRetry={retry} />;
  if (!passage) return <p className="text-muted-foreground">Carregando...</p>;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">
          {passage.book.title}, trecho {passage.number} de {passage.total}
        </p>
        <h1 className="font-serif text-3xl leading-tight font-semibold">
          {passage.sections[0].title}
        </h1>
        {passage.part_title && (
          <p className="text-muted-foreground">{passage.part_title}</p>
        )}
      </header>

      <PassageText passage={passage} setRead={setRead} />

      {passage.number > 1 && (
        <Link
          href={`/leituras/espirituais/${passage.book.slug}?trecho=${passage.number - 1}`}
          className="flex min-h-10 items-center self-start text-sm underline underline-offset-4"
        >
          Reler o trecho anterior
        </Link>
      )}
    </div>
  );
}

LeituraEspiritualPage.title = "Leituras espirituais";
