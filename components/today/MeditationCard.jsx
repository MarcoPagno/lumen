import Link from "next/link";
import useSWR from "swr";
import { Check } from "lucide-react";
import { Button } from "src/components/ui/button";
import Card from "components/Card.jsx";
import { useMeditationItem } from "hooks/useMeditationItem.js";
import { fetchAPI } from "utils/fetcher.js";

export default function MeditationCard({ date }) {
  const { item } = useMeditationItem(date);
  const { data: meditation } = useSWR(
    item ? `/api/v1/meditations/${date}` : null,
    fetchAPI,
    { revalidateOnFocus: false },
  );

  if (!item) return null;

  if (item.is_done) {
    return (
      <Link
        href="/falar-com-deus"
        className="flex min-h-12 items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3"
      >
        <span
          aria-hidden="true"
          className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
        >
          <Check className="size-4" strokeWidth={3} />
        </span>
        Você já leu o Falar com Deus de hoje
      </Link>
    );
  }

  return (
    <Card>
      <h2 className="text-sm text-muted-foreground">Falar com Deus de hoje</h2>
      <p className="font-serif text-2xl leading-tight font-semibold">
        {meditation && meditation.is_confirmed !== false
          ? meditation.title
          : "Meditação do dia"}
      </p>
      <Button asChild className="self-start">
        <Link href="/falar-com-deus">Ler a meditação</Link>
      </Button>
    </Card>
  );
}
