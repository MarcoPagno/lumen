import { renderToStaticMarkup } from "react-dom/server";
import { SWRConfig } from "swr";
import CalendarioPage from "pages/calendario/index.js";
import Home from "pages/index.js";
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

test("API errors never reach the screen in English", () => {
  expect(translateApiMessage("Only 12 pages are left in this goal")).toBe(
    "Faltam só 12 páginas neste livro.",
  );
  expect(translateApiMessage("Something new")).toBe(
    "Não foi possível concluir. Tente de novo.",
  );
});
