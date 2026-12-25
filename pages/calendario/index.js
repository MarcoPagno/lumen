import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "src/components/ui/button";
import Card from "components/Card.jsx";
import DayRow from "components/today/DayRow.jsx";
import {
  IndulgenceConditions,
  IndulgenceList,
} from "components/today/IndulgenceCard.jsx";
import { useToday } from "hooks/useToday.js";
import indulgences from "models/indulgences.js";
import liturgicalCalendar from "models/liturgical-calendar.js";
import { formatDate, formatShortDate } from "utils/dates.js";
import { isNoteworthy } from "utils/liturgy.js";

function shiftMonth(month, offset) {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber - 1 + offset, 1))
    .toISOString()
    .slice(0, 7);
}

function getMonthDays(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const length = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return liturgicalCalendar.getDays(`${month}-01`, length);
}

export default function CalendarioPage() {
  const today = useToday();
  if (!today) return <div className="min-h-screen" />;
  return <Calendar today={today.date} />;
}

function Calendar({ today }) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const [showsAll, setShowsAll] = useState(false);

  const [showsPast, setShowsPast] = useState(false);

  // The page only renders after mounting, too late for the browser to find the
  // anchor by itself.
  useEffect(() => {
    const anchor = window.location.hash.slice(1);
    if (anchor) document.getElementById(anchor)?.scrollIntoView();
  }, []);

  const isCurrentMonth = month === today.slice(0, 7);
  const monthDays = getMonthDays(month);
  const listedDays = monthDays.filter(
    (day) => showsAll || day.date === today || isNoteworthy(day),
  );
  const pastDays = isCurrentMonth
    ? listedDays.filter((day) => day.date < today)
    : [];
  const days = showsPast
    ? listedDays
    : listedDays.filter((day) => !pastDays.includes(day));
  const datedIndulgences = monthDays.flatMap((day) =>
    day.indulgences.map((item) => ({
      ...item,
      key: `${day.date}-${item.key}`,
      title: `${formatShortDate(day.date)}: ${item.title}`,
    })),
  );
  const temporary = indulgences.getTemporary(today);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Calendário e indulgências</h1>

      <Card>
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="icon-lg"
            aria-label="Mês anterior"
            onClick={() => setMonth(shiftMonth(month, -1))}
          >
            <ChevronLeft />
          </Button>
          <h2 className="font-medium first-letter:uppercase" aria-live="polite">
            {formatDate(`${month}-01`, { month: "long", year: "numeric" })}
          </h2>
          <Button
            variant="ghost"
            size="icon-lg"
            aria-label="Próximo mês"
            onClick={() => setMonth(shiftMonth(month, 1))}
          >
            <ChevronRight />
          </Button>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="outline" onClick={() => setShowsAll(!showsAll)}>
            {showsAll ? "Só os dias importantes" : "Mostrar todos os dias"}
          </Button>
          {pastDays.length > 0 && (
            <Button variant="ghost" onClick={() => setShowsPast(!showsPast)}>
              {showsPast ? "Esconder dias anteriores" : "Ver dias anteriores"}
            </Button>
          )}
          {!isCurrentMonth && (
            <Button variant="ghost" onClick={() => setMonth(today.slice(0, 7))}>
              Voltar para hoje
            </Button>
          )}
        </div>
        <ul className="flex flex-col divide-y divide-border">
          {days.map((day) => (
            <DayRow key={day.date} day={day} isToday={day.date === today} />
          ))}
        </ul>
      </Card>

      <Card id="indulgencias" className="scroll-mt-20">
        <h2 className="text-lg font-semibold">
          Como lucrar a indulgência plenária
        </h2>
        <p>
          Faça a obra indicada, em estado de graça e com a intenção de lucrar a
          indulgência, para si ou para um falecido. Só uma por dia, com estas
          condições:
        </p>
        <IndulgenceConditions />
      </Card>

      {(datedIndulgences.length > 0 || temporary.length > 0) && (
        <Card className="gap-4">
          <h2 className="text-lg font-semibold">Neste mês</h2>
          <IndulgenceList items={datedIndulgences} />
          <IndulgenceList
            items={temporary.map((item) => ({
              ...item,
              title: `Até ${formatDate(item.to, { dateStyle: "short" })}: ${item.title}`,
            }))}
          />
        </Card>
      )}

      <Card className="gap-4">
        <h2 className="text-lg font-semibold">Em qualquer dia</h2>
        <IndulgenceList items={indulgences.ANY_DAY} />
      </Card>

      <Card>
        <h2 className="text-lg font-semibold">Os cinco preceitos da Igreja</h2>
        <ol className="flex list-decimal flex-col gap-2 pl-5">
          <li>
            Participar da missa aos domingos e dias de preceito, e guardar o
            descanso.
          </li>
          <li>Confessar os pecados graves ao menos uma vez por ano.</li>
          <li>Comungar ao menos no Tempo Pascal.</li>
          <li>Guardar o jejum e a abstinência nos dias marcados.</li>
          <li>Ajudar a Igreja em suas necessidades.</li>
        </ol>
        <p className="text-sm text-muted-foreground">
          Antes de comungar, uma hora de jejum, menos água e remédios.
        </p>
      </Card>

      <p className="text-sm text-muted-foreground">
        Calendário calculado com as normas do Brasil. Festas do padroeiro e
        decisões da sua diocese não aparecem aqui: na dúvida, confirme na
        paróquia.
      </p>
    </div>
  );
}

CalendarioPage.title = "Calendário e indulgências";
CalendarioPage.isPublic = true;
