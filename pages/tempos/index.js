import { useEffect, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { Plus } from "lucide-react";
import { Button } from "src/components/ui/button";
import Card, { LoadError } from "components/Card.jsx";
import FormError from "components/FormError.jsx";
import CheckRow from "components/today/CheckRow.jsx";
import RoutineItemForm from "components/today/RoutineItemForm.jsx";
import { useToday } from "hooks/useToday.js";
import seasonModel from "models/season.js";
import routineService from "services/routineService.js";
import { parseApiError } from "utils/api.js";
import { describeWeekdays } from "utils/dates.js";
import { fetchAPI } from "utils/fetcher.js";
import {
  describeCountdown,
  formatLongDate,
  getSeasonItems,
} from "utils/seasons.js";

const INTRODUCTIONS = {
  lent: "Quarenta dias de jejum, oração e esmola, para chegar convertido à Páscoa. Os domingos não contam: neles não se faz penitência.",
  advent:
    "Quatro semanas de espera pelo Natal. A penitência é mais leve do que na Quaresma: vigiar, rezar mais e abrir espaço para Jesus.",
};

const ADVICE = {
  lent: "Uma de cada grupo já é bastante. Se você tem alguma doença, está grávida ou toma remédio, não mude a alimentação sem falar com seu médico.",
  advent: "Um ou dois oferecimentos pequenos, vividos todo dia, já bastam.",
};

export default function TemposPage() {
  const today = useToday();
  if (!today) return <div className="min-h-screen" />;
  return <Seasons date={today.date} />;
}

function Seasons({ date }) {
  const seasons = seasonModel.getUpcoming(date);
  const [selectedSlug, setSelectedSlug] = useState(seasons[0].slug);
  const season = seasons.find(({ slug }) => slug === selectedSlug);
  const { data, error, mutate } = useSWR("/api/v1/routine/items", fetchAPI);

  return (
    <div data-liturgical="violet" className="flex flex-col gap-6">
      <div className="flex gap-2">
        {seasons.map((option) => (
          <Button
            key={option.key}
            variant="outline"
            aria-pressed={option === season}
            className={
              option === season
                ? "border-liturgical bg-liturgical-soft text-liturgical"
                : undefined
            }
            onClick={() => setSelectedSlug(option.slug)}
          >
            {option.name} {option.start.slice(0, 4)}
          </Button>
        ))}
      </div>

      <header className="flex flex-col gap-2 rounded-3xl bg-liturgical-soft p-5 sm:p-6">
        <h1 className="font-serif text-3xl font-semibold text-liturgical">
          {season.name}
        </h1>
        <p>
          De {formatLongDate(season.start)} a {formatLongDate(season.end)}.{" "}
          {describeCountdown(season, date)}.
        </p>
        <p>{INTRODUCTIONS[season.slug]}</p>
      </header>

      {error && !data && <LoadError onRetry={mutate} />}
      {!data && !error && (
        <p className="text-muted-foreground">Carregando...</p>
      )}
      {data && (
        <SeasonPlan
          key={season.key}
          season={season}
          date={date}
          items={data}
          onChange={mutate}
        />
      )}
    </div>
  );
}

function SeasonPlan({ season, date, items, onChange }) {
  const { groups, offerings, readings } = seasonModel.plans[season.slug];
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState(null);

  const chosen = getSeasonItems(items, season);
  const own = chosen.filter((item) => !item.template_slug);

  // The plan loads after the page, too late for the browser to find the anchor.
  useEffect(() => {
    const anchor = window.location.hash.slice(1);
    if (anchor) document.getElementById(anchor)?.scrollIntoView();
  }, []);

  async function toggle(slug) {
    const item = chosen.find(({ template_slug }) => template_slug === slug);
    const response = item
      ? await routineService.removeItem(item.id)
      : await routineService.createItem({
          season: season.key,
          template_slug: slug,
        });
    setError(response.ok ? null : await parseApiError(response));
    onChange();
  }

  async function removeOwn(item) {
    if (!window.confirm(`Tirar “${item.title}”?`)) return;
    const response = await routineService.removeItem(item.id);
    setError(response.ok ? null : await parseApiError(response));
    onChange();
  }

  return (
    <>
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-xl font-semibold">Meu oferecimento</h2>
          <p className="text-muted-foreground">
            O que você marcar entra na sua lista do dia, só durante{" "}
            {season.slug === "lent" ? "a Quaresma" : "o Advento"}.{" "}
            {ADVICE[season.slug]}
          </p>
        </div>

        <FormError error={error} />

        {groups.map((group) => (
          <Card key={group.slug}>
            <h3 className="font-medium text-liturgical">{group.title}</h3>
            <ul className="flex flex-col">
              {offerings
                .filter((offering) => offering.group === group.slug)
                .map((offering) => (
                  <Offering
                    key={offering.slug}
                    offering={offering}
                    slug={seasonModel.getItemSlug(season, offering.slug)}
                    items={items}
                    onToggle={toggle}
                  />
                ))}
            </ul>
          </Card>
        ))}

        <Card>
          <h3 className="font-medium text-liturgical">Do meu jeito</h3>
          {own.length > 0 && (
            <ul className="flex flex-col divide-y divide-border">
              {own.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <div>
                    <p className="font-medium">{item.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {[describeWeekdays(item.weekdays), item.cue]
                        .filter(Boolean)
                        .join(". ")}
                    </p>
                  </div>
                  <Button variant="ghost" onClick={() => removeOwn(item)}>
                    Tirar
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {isAdding ? (
            <RoutineItemForm
              season={season}
              onSaved={() => {
                setIsAdding(false);
                onChange();
              }}
              onCancel={() => setIsAdding(false)}
            />
          ) : (
            <Button
              variant="outline"
              className="self-start"
              onClick={() => setIsAdding(true)}
            >
              <Plus />
              {season.slug === "lent"
                ? "Escrever minha penitência"
                : "Escrever meu oferecimento"}
            </Button>
          )}
        </Card>
      </section>

      <section id="leitura" className="flex scroll-mt-20 flex-col gap-3">
        <div>
          <h2 className="text-xl font-semibold">Uma leitura para o tempo</h2>
          <p className="text-muted-foreground">
            Escolha uma. Se escolher outra depois, ela fica no lugar.
          </p>
        </div>
        {readings.map((reading) => (
          <Reading
            key={reading.slug}
            season={season}
            reading={reading}
            date={date}
            isChosen={chosen.some(
              ({ template_slug }) =>
                template_slug === seasonModel.getReadingSlug(season, reading),
            )}
            onToggle={toggle}
          />
        ))}
      </section>
    </>
  );
}

function Offering({ offering, slug, items, onToggle }) {
  const isChosen = items.some(({ template_slug }) => template_slug === slug);
  const isCovered =
    offering.covered_by &&
    items.some(({ template_slug }) => template_slug === offering.covered_by);

  const schedule = offering.from ? null : describeWeekdays(offering.weekdays);

  return (
    <CheckRow
      isLiturgical
      title={offering.title}
      detail={
        isCovered && !isChosen
          ? "Já está na sua rotina"
          : [schedule, offering.cue].filter(Boolean).join(". ")
      }
      isDone={isChosen}
      keepsTitle
      onToggle={isCovered && !isChosen ? undefined : () => onToggle(slug)}
    />
  );
}

function Reading({ season, reading, date, isChosen, onToggle }) {
  const todayEntry = seasonModel.getReadingEntry(season, reading, date);

  return (
    <Card className={isChosen ? "border-liturgical" : undefined}>
      <div>
        <h3 className="font-serif text-xl font-semibold">{reading.title}</h3>
        <p className="text-muted-foreground">{reading.description}</p>
      </div>
      {todayEntry && (
        <p>
          <span className="font-medium">Hoje: </span>
          <EntryTitle entry={todayEntry} />
        </p>
      )}
      <Button
        variant={isChosen ? "outline" : "default"}
        className={
          isChosen
            ? "self-start"
            : "self-start bg-liturgical text-card hover:bg-liturgical/90"
        }
        onClick={() => onToggle(seasonModel.getReadingSlug(season, reading))}
      >
        {isChosen ? "Deixar esta leitura" : "Escolher esta"}
      </Button>
      <details>
        <summary className="min-h-10 cursor-pointer py-2 text-sm font-medium">
          Ver o plano completo
        </summary>
        <ol className="flex list-decimal flex-col gap-1 pl-7">
          {reading.entries.map((entry) => (
            <li key={entry.title}>
              <EntryTitle entry={entry} />
            </li>
          ))}
        </ol>
      </details>
    </Card>
  );
}

function EntryTitle({ entry }) {
  if (!entry.text) return entry.title;
  return (
    <Link
      href={`/tempos/${entry.text}`}
      className="underline underline-offset-4"
    >
      {entry.title}
    </Link>
  );
}

TemposPage.title = "Quaresma e Advento";
