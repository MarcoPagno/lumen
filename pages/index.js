import { useRef } from "react";
import Link from "next/link";
import useSWR from "swr";
import { Button } from "src/components/ui/button";
import Card, { LoadError } from "components/Card.jsx";
import ChurchToday from "components/today/ChurchToday.jsx";
import ChurchWeek from "components/today/ChurchWeek.jsx";
import ConfessionCard from "components/today/ConfessionCard.jsx";
import DayPlan from "components/today/DayPlan.jsx";
import IndulgenceCard from "components/today/IndulgenceCard.jsx";
import LiturgicalHero from "components/today/LiturgicalHero.jsx";
import PenanceCard from "components/today/PenanceCard.jsx";
import ForgottenYesterday from "components/today/ForgottenYesterday.jsx";
import MeditationCard from "components/today/MeditationCard.jsx";
import SpiritualBooks from "components/today/SpiritualBooks.jsx";
import QuickReading from "components/today/QuickReading.jsx";
import { DueQuestion, QuoteOfTheDay } from "components/today/StudyToday.jsx";
import SeasonCard from "components/today/SeasonCard.jsx";
import WeekRecord from "components/today/WeekRecord.jsx";
import WeeklyFocus from "components/today/WeeklyFocus.jsx";
import { useToday } from "hooks/useToday.js";
import { useUser } from "hooks/useUser.js";
import liturgicalCalendar from "models/liturgical-calendar.js";
import routineService from "services/routineService.js";
import { fetchAPI } from "utils/fetcher.js";

export default function Home() {
  const today = useToday();
  const { user, isLoading: isUserLoading } = useUser();

  if (!today || isUserLoading) return <div className="min-h-screen" />;

  const day = liturgicalCalendar.getDay(today.date);

  return (
    <div className="flex flex-col gap-4">
      <LiturgicalHero day={day} />
      {user?.features?.includes("read:routine:self") && (
        <SeasonCard date={today.date} />
      )}
      <MeditationCard date={today.date} />
      {user?.features?.includes("read:book:self") && (
        <SpiritualBooks date={today.date} />
      )}
      {user?.features?.includes("read:reading") && <QuickReading />}
      {user?.features?.includes("read:topic:self") && <DueQuestion />}
      {user?.features?.includes("read:reading_log:self") && (
        <QuoteOfTheDay date={today.date} />
      )}
      {user?.features?.includes("read:routine:self") ? (
        <Routine user={user} today={today} day={day} />
      ) : (
        <>
          <ChurchToday day={day} />
          <IndulgenceCard day={day} />
          <ChurchWeek date={today.date} />
          {!user && (
            <Card>
              <p>Entre para montar sua rotina e marcar o seu dia.</p>
              <Button asChild className="self-start">
                <Link href="/login">Entrar</Link>
              </Button>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function Routine({ user, today, day }) {
  const pendingChecks = useRef(0);
  const { data, error, mutate } = useSWR(
    `/api/v1/routine?date=${today.date}`,
    fetchAPI,
  );
  const {
    data: penances,
    error: penancesError,
    mutate: mutatePenances,
  } = useSWR(
    user.features.includes("read:penance:self")
      ? "/api/v1/penances?status=pending"
      : null,
    fetchAPI,
  );

  const { data: goalsData, mutate: mutateGoals } = useSWR(
    user.features.includes("read:reading_goal:self")
      ? "/api/v1/reading-goals"
      : null,
    fetchAPI,
  );

  function refresh() {
    return Promise.all([mutate(), mutateGoals(), mutatePenances()]);
  }

  // The tap shows at once and is undone if saving fails. The server's answer
  // only comes in after the last tap, so that it never hides a newer one.
  async function check(body, apply) {
    const isDone = body.is_done;
    pendingChecks.current++;
    mutate((current) => apply(current, isDone), { revalidate: false });

    const response = await routineService.setCheck({
      ...body,
      date: today.date,
    });
    pendingChecks.current--;

    if (!response.ok) {
      mutate((current) => apply(current, !isDone), { revalidate: false });
      window.alert("Não foi possível salvar. Verifique sua conexão.");
    }
    if (pendingChecks.current === 0) mutate();
  }

  function toggleItem(item) {
    check({ item_id: item.id, is_done: !item.is_done }, (current, isDone) => ({
      ...current,
      items: current.items.map((other) =>
        other.id === item.id ? { ...other, is_done: isDone } : other,
      ),
    }));
  }

  function toggleObligation(key, isDone) {
    check({ obligation_key: key, is_done: isDone }, (current, isChecked) => ({
      ...current,
      obligation_checks: [
        ...current.obligation_checks.filter((other) => other !== key),
        ...(isChecked ? [key] : []),
      ],
    }));
  }

  return (
    <>
      <ChurchToday
        day={day}
        checks={data?.obligation_checks}
        onToggle={data && toggleObligation}
      />

      <IndulgenceCard day={day} />

      {error && !data && <LoadError onRetry={mutate} />}
      {!data && !error && (
        <div
          aria-label="Carregando sua rotina"
          className="h-96 animate-pulse rounded-2xl bg-muted"
        />
      )}
      {data && (
        <DayPlan
          routine={data}
          goals={goalsData?.goals}
          today={today}
          onToggle={toggleItem}
          onChange={refresh}
        />
      )}
      {data && today.hour < 12 && (
        <ForgottenYesterday date={today.date} onChange={refresh} />
      )}

      {penancesError && !penances && data && (
        <LoadError onRetry={mutatePenances} />
      )}
      {penances?.length > 0 && data?.is_light_day && (
        <p className="text-sm text-muted-foreground">
          As penitências esperam até amanhã.
        </p>
      )}
      {penances?.length > 0 && data && !data.is_light_day && (
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="text-lg font-semibold">Para reparar e recomeçar</h2>
            <p className="text-sm text-muted-foreground">
              Propostas suas, não obrigações da Igreja.
            </p>
          </div>
          {penances.map((penance) => (
            <PenanceCard
              key={penance.id}
              penance={penance}
              onChange={refresh}
            />
          ))}
        </section>
      )}

      <ChurchWeek date={today.date} />
      {data && (
        <>
          <ConfessionCard
            settings={data.settings}
            date={today.date}
            onChange={mutate}
          />
          <WeeklyFocus settings={data.settings} onChange={mutate} />
        </>
      )}
      {data && <WeekRecord week={data.week} />}
    </>
  );
}

Home.title = "Hoje";
Home.isPublic = true;
