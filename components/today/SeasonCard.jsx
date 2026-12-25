import { useEffect, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { Button } from "src/components/ui/button";
import Card from "components/Card.jsx";
import { fetchAPI } from "utils/fetcher.js";
import {
  describeCountdown,
  getHighlightedSeason,
  getSeasonItems,
} from "utils/seasons.js";

const DISMISSED_KEY = "lumen:dismissedSeason";

export default function SeasonCard({ date }) {
  const season = getHighlightedSeason(date);
  const { data: items } = useSWR(
    season ? "/api/v1/routine/items" : null,
    fetchAPI,
  );
  const [dismissedSeason, setDismissedSeason] = useState(null);

  useEffect(() => {
    setDismissedSeason(localStorage.getItem(DISMISSED_KEY));
  }, []);

  if (!season || !items) return null;

  const chosen = getSeasonItems(items, season);
  const isActive = date >= season.start;
  if (chosen.length === 0 && dismissedSeason === season.key) return null;

  function handleDismiss() {
    localStorage.setItem(DISMISSED_KEY, season.key);
    setDismissedSeason(season.key);
  }

  return (
    <Card
      data-liturgical="violet"
      className="border-liturgical bg-liturgical-soft"
    >
      <div>
        <h2 className="font-serif text-2xl font-semibold text-liturgical">
          {season.name}
        </h2>
        <p>{describeCountdown(season, date)}.</p>
      </div>

      {chosen.length > 0 ? (
        <>
          <p>
            <span className="font-medium">Seu oferecimento: </span>
            {chosen.map(({ title }) => title).join("; ")}.
          </p>
          <Link
            href="/tempos"
            className="flex min-h-10 items-center self-start font-medium text-liturgical underline underline-offset-4"
          >
            Ver ou mudar
          </Link>
        </>
      ) : (
        <>
          <p>
            {isActive
              ? "Ainda dá tempo de escolher um oferecimento e uma leitura para estes dias."
              : "Escolha com calma o que vai oferecer e o que vai ler nestes dias."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              asChild
              className="bg-liturgical text-card hover:bg-liturgical/90"
            >
              <Link href="/tempos">Escolher</Link>
            </Button>
            <Button variant="ghost" onClick={handleDismiss}>
              Agora não
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
