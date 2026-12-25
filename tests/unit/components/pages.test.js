import { renderToStaticMarkup } from "react-dom/server";
import { SWRConfig } from "swr";
import CalendarioPage from "pages/calendario/index.js";
import Home from "pages/index.js";
import FalarComDeusPage from "pages/falar-com-deus/index.js";
import TemposPage from "pages/tempos/index.js";
import { useToday } from "hooks/useToday.js";
import { useUser } from "hooks/useUser.js";
import { translateApiMessage } from "utils/api.js";

jest.mock("hooks/useToday.js");
jest.mock("hooks/useUser.js");

const user = {
  id: "1",
  features: [
    "read:reading",
    "read:routine:self",
    "read:penance:self",
    "read:reading_goal:self",
  ],
};

const routine = {
  is_light_day: false,
  obligation_checks: [],
  week: [],
  settings: {
    weekly_focus: null,
    weekly_focus_cue: null,
    is_weekly_focus_current: false,
    last_confession_date: "2026-11-01",
    confession_interval_days: 30,
  },
  items: [
    {
      id: "a",
      title: "Terço",
      template_slug: "terco",
      period: "anytime",
      link: "/oracoes#terco",
      is_done: false,
    },
    {
      id: "b",
      title: "Meta de leitura do dia",
      period: "anytime",
      auto_source: "reading_goal",
      is_done: false,
    },
  ],
};

const penance = {
  id: "p",
  description: "Rezar um terço",
  source: "routine_item",
  source_id: "a",
  assigned_date: "2026-12-24",
};

const goals = [
  {
    id: "g",
    title: "Confissões",
    today: { target_pages: 12, pages_read: 0, confirmed: false },
  },
  { id: "h", title: "Filoteia", today: null, is_overdue: true },
];

function renderHome({ user, date, fallback = {} }) {
  useToday.mockReturnValue({ date, hour: 9 });
  useUser.mockReturnValue({ user, isLoading: false });
  return renderToStaticMarkup(
    <SWRConfig value={{ fallback }}>
      <Home />
    </SWRConfig>,
  );
}

describe("Home", () => {
  test("gathers the Church's day, the plan, the penances and the week", () => {
    const html = renderHome({
      user,
      date: "2026-12-25",
      fallback: {
        "/api/v1/routine?date=2026-12-25": routine,
        "/api/v1/penances?status=pending": [penance],
        "/api/v1/reading-goals": { goals, streak: 0 },
        "/api/v1/readings/next?languages=pt,en": {
          id: "r",
          title: "Ortodoxia",
          author: { name: "G. K. Chesterton" },
        },
      },
    });

    const sections = [
      "Natal do Senhor",
      "Ortodoxia",
      "Dia de preceito: Santa Missa",
      "Seu dia",
      "12 páginas de Confissões",
      "O prazo de Filoteia passou",
      "Para reparar e recomeçar",
      "Próximos dias na Igreja",
      "Hora de se confessar",
      "Luta da semana",
    ];
    const positions = sections.map((section) => html.indexOf(section));
    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  test("invites to choose an offering days before Lent, then shows it", () => {
    const items = "/api/v1/routine/items";
    const before = renderHome({
      user,
      date: "2027-02-03",
      fallback: { [items]: [] },
    });
    expect(before).toContain("Começa em 7 dias");
    expect(before).toContain('href="/tempos"');

    const chosen = { id: "s", title: "Ficar sem doces", season: "lent-2027" };
    const during = renderHome({
      user,
      date: "2027-02-20",
      fallback: { [items]: [chosen] },
    });
    expect(during).toContain("Faltam 36 dias para a Páscoa");
    expect(during).toContain("Ficar sem doces");

    const outside = renderHome({
      user,
      date: "2026-12-25",
      fallback: { [items]: [] },
    });
    expect(outside).not.toContain("Quaresma");
  });

  test("holds the penances back on a light day", () => {
    const html = renderHome({
      user,
      date: "2026-12-25",
      fallback: {
        "/api/v1/routine?date=2026-12-25": { ...routine, is_light_day: true },
        "/api/v1/penances?status=pending": [penance],
      },
    });
    expect(html).toContain("As penitências esperam até amanhã");
    expect(html).not.toContain("Rezar um terço");
  });

  test("never looks finished while the routine is loading", () => {
    const html = renderHome({ user, date: "2026-12-25" });
    expect(html).toContain("Carregando sua rotina");
    expect(html).not.toContain("completo");
  });

  test("shows the Church's part to visitors, without anything to tick", () => {
    const html = renderHome({ user: null, date: "2027-02-10" });
    expect(html).toContain("Abstinência de carne");
    expect(html).toContain("Entrar");
    expect(html).not.toContain('role="checkbox"');
  });
});

test("the calendar starts at today, even on an ordinary day", () => {
  useToday.mockReturnValue({ date: "2026-12-23", hour: 9 });
  const html = renderToStaticMarkup(<CalendarioPage />);
  expect(html).toContain("(hoje)");
  expect(html).toContain("Ver dias anteriores");
  expect(html).not.toContain("Imaculada Conceição");
});

describe("Falar com Deus", () => {
  const date = "2026-12-25";
  const meditation = {
    date,
    title: "MEDITAÇÃO DE NATAL",
    html: "<p>Texto.</p>",
    is_confirmed: true,
  };
  const withMeditation = (isDone) => ({
    [`/api/v1/meditations/${date}`]: meditation,
    [`/api/v1/routine?date=${date}`]: {
      ...routine,
      items: [
        {
          id: "m",
          title: "Meditação: Falar com Deus",
          template_slug: "meditacao",
          period: "morning",
          is_done: isDone,
        },
      ],
    },
  });

  function renderPage(user, fallback) {
    useToday.mockReturnValue({ date, hour: 9 });
    useUser.mockReturnValue({ user, isLoading: false });
    return renderToStaticMarkup(
      <SWRConfig value={{ fallback }}>
        <FalarComDeusPage />
      </SWRConfig>,
    );
  }

  test("is on the home page only while it is part of the routine", () => {
    const toRead = renderHome({ user, date, fallback: withMeditation(false) });
    expect(toRead).toContain("MEDITAÇÃO DE NATAL");
    expect(toRead).toContain("Ler a meditação");

    const read = renderHome({ user, date, fallback: withMeditation(true) });
    expect(read).toContain("Você já leu o Falar com Deus de hoje");
    expect(read).not.toContain("Ler a meditação");

    const without = renderHome({
      user,
      date,
      fallback: { [`/api/v1/routine?date=${date}`]: routine },
    });
    expect(without).not.toContain("Falar com Deus");
  });

  test("shows at the end of the text whether it was read", () => {
    expect(renderPage(user, withMeditation(false))).toContain("Já li");
    expect(renderPage(user, withMeditation(true))).toContain(
      "Lida e marcada na sua rotina",
    );
    const visitor = renderPage(null, withMeditation(false));
    expect(visitor).toContain("Texto.");
    expect(visitor).not.toContain("Já li");
  });
});

test("the seasons page offers the catalogue and one reading", () => {
  useToday.mockReturnValue({ date: "2026-12-25", hour: 9 });
  const html = renderToStaticMarkup(
    <SWRConfig
      value={{
        fallback: {
          "/api/v1/routine/items": [
            {
              id: "1",
              title: "Ficar sem refrigerante",
              template_slug: "lent-2027:sem-refrigerante",
              season: "lent-2027",
            },
            { id: "2", title: "Terço", template_slug: "terco", season: null },
          ],
        },
      }}
    >
      <TemposPage />
    </SWRConfig>,
  );
  expect(html).toContain("De 10 de fevereiro a 27 de março");
  expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
  expect(html).toContain("Já está na sua rotina");
  expect(html).toContain("Escrever minha penitência");
  expect(html).toContain("São Marcos e São João");
});

test("API errors never reach the screen in English", () => {
  expect(translateApiMessage("Only 12 pages are left in this goal")).toBe(
    "Faltam só 12 páginas neste livro.",
  );
  expect(translateApiMessage("Something new")).toBe(
    "Não foi possível concluir. Tente de novo.",
  );
});
