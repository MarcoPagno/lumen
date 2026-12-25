import useSWR from "swr";
import MeditationProgress from "components/MeditationProgress.jsx";
import { useToday } from "hooks/useToday.js";
import { fetchAPI } from "utils/fetcher.js";
import { formatDate } from "utils/dates.js";

const SOURCE_URL = "https://hablarcondios.org/pt/meditacao-diaria/";

// Loaded by date in the browser, not built with the page: a stored page would
// show the previous day to whoever opens it first.
export default function FalarComDeusPage() {
  const today = useToday();
  const {
    data: meditation,
    error,
    mutate,
  } = useSWR(today ? `/api/v1/meditations/${today.date}` : null, fetchAPI, {
    revalidateOnFocus: false,
  });

  if (error && !meditation) {
    return (
      <div role="alert" className="flex flex-col items-start gap-2">
        <p>Não foi possível carregar a meditação de hoje.</p>
        <button
          type="button"
          className="min-h-10 font-medium text-primary underline"
          onClick={() => mutate()}
        >
          Tentar de novo
        </button>
        <SourceLink />
      </div>
    );
  }

  if (!meditation) {
    return <p className="text-muted-foreground">Carregando a meditação...</p>;
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground first-letter:uppercase">
          {formatDate(meditation.date, {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </p>
        <h1 className="font-serif text-3xl leading-tight font-semibold text-balance">
          {meditation.title}
        </h1>
        {meditation.day && (
          <p className="text-sm text-muted-foreground">{meditation.day}</p>
        )}
      </header>

      {meditation.is_confirmed === false && (
        <p role="status" className="rounded-2xl bg-muted px-4 py-3">
          O site de origem parece ainda não ter publicado a meditação de hoje.
          Esta pode ser de outro dia.
        </p>
      )}

      <article
        className="prose max-w-none dark:prose-invert"
        dangerouslySetInnerHTML={{ __html: meditation.html }}
      />
      {meditation.is_confirmed !== false && (
        <MeditationProgress key={meditation.date} date={meditation.date} />
      )}
      <SourceLink />
    </div>
  );
}

function SourceLink() {
  return (
    <a
      href={SOURCE_URL}
      target="_blank"
      rel="noreferrer"
      className="text-sm text-muted-foreground underline"
    >
      Abrir no site original
    </a>
  );
}

FalarComDeusPage.title = "Falar com Deus";
FalarComDeusPage.isPublic = true;
