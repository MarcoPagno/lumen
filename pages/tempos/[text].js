import Link from "next/link";
import { useRouter } from "next/router";
import useSWR from "swr";
import { LoadError } from "components/Card.jsx";
import { fetchAPI } from "utils/fetcher.js";

export default function TextoDoTempoPage() {
  const { query } = useRouter();
  const { data, error, mutate } = useSWR(
    query.text ? `/api/v1/season-texts/${query.text}` : null,
    fetchAPI,
    { revalidateOnFocus: false },
  );

  if (error && !data) return <LoadError onRetry={mutate} />;
  if (!data) return <p className="text-muted-foreground">Carregando...</p>;

  return (
    <div data-liturgical="violet" className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <Link
          href="/tempos#leitura"
          className="flex min-h-10 items-center self-start text-sm font-medium text-liturgical underline underline-offset-4"
        >
          {data.reading_title}
        </Link>
        <h1 className="font-serif text-3xl leading-tight font-semibold">
          {data.title}
        </h1>
        <p className="text-muted-foreground">{data.author}</p>
      </header>

      {data.content ? (
        <article
          className="prose prose-lg max-w-none font-serif dark:prose-invert"
          dangerouslySetInnerHTML={{ __html: data.content }}
        />
      ) : (
        <p>Não foi possível carregar o texto agora.</p>
      )}

      <p className="text-sm text-muted-foreground">
        Fonte:{" "}
        <a
          href={data.url}
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          vatican.va
        </a>
      </p>
    </div>
  );
}

TextoDoTempoPage.title = "Leitura do tempo";
