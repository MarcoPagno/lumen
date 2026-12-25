import { renderToStaticMarkup } from "react-dom/server";
import { SWRConfig } from "swr";
import MetasPage from "pages/metas/index.js";
import { useToday } from "hooks/useToday.js";
import {
  describePlan,
  describeTodayQuota,
  getPlanValues,
  toPlanInput,
} from "utils/readingGoals.js";

jest.mock("hooks/useToday.js");

const date = "2027-01-01";
const goal = {
  id: "g",
  title: "Confissões",
  total_pages: 100,
  pages_read: 20,
  deadline_date: null,
  pages_per_day: 10,
  missed_day_policy: "catch_up",
  forecast_date: "2027-01-08",
  status: "active",
  is_overdue: false,
  today: {
    target_pages: 20,
    carried_pages: 10,
    pages_read: 0,
    confirmed: false,
  },
  yesterday: null,
};

function renderPage(goals) {
  useToday.mockReturnValue({ date, hour: 9 });
  return renderToStaticMarkup(
    <SWRConfig
      value={{ fallback: { "/api/v1/reading-goals": { goals, streak: 0 } } }}
    >
      <MetasPage />
    </SWRConfig>,
  );
}

describe("Goals page", () => {
  test("a new goal asks for the pace and what to do on a missed day", () => {
    const html = renderPage([]);
    expect(html).toContain("Páginas por dia");
    expect(html).toContain("Data para terminar");
    expect(html).toContain("Readequar a meta");
    expect(html).toContain("Compensar no dia seguinte");
  });

  test("shows the forecast, what was carried and how to adjust", () => {
    const html = renderPage([goal]);
    expect(html).toContain("Previsão de término: 8 de janeiro de 2027");
    expect(html).toContain("20 páginas, sendo 10 de dias anteriores");
    expect(html).toContain("Ajustar meta");
  });

  test("an overdue goal opens the plan right away", () => {
    const html = renderPage([
      {
        ...goal,
        pages_per_day: null,
        deadline_date: "2026-12-30",
        is_overdue: true,
        today: null,
      },
    ]);
    expect(html).toContain("O prazo passou");
    expect(html).toContain("Salvar ajuste");
  });
});

describe("Plan form", () => {
  test("describes the plan while it is filled in", () => {
    const describeWith = (plan, values) =>
      describePlan({
        plan: { ...getPlanValues(), ...plan },
        totalPages: 100,
        pagesRead: 0,
        pagesReadToday: 0,
        date,
        ...values,
      });

    expect(describeWith({ pages_per_day: "10" })).toBe(
      "Você termina em 10 de janeiro de 2027 (10 dias).",
    );
    expect(
      describeWith({ pace: "deadline", deadline_date: "2027-01-05" }),
    ).toBe("Dá 20 páginas por dia.");
    expect(describeWith({ pages_per_day: "" })).toBeNull();
    expect(describeWith({ pages_per_day: "10" }, { totalPages: 0 })).toBeNull();
  });

  test("sends only the chosen pace", () => {
    expect(toPlanInput(getPlanValues(goal))).toEqual({
      missed_day_policy: "catch_up",
      pages_per_day: 10,
    });
    expect(
      toPlanInput({
        ...getPlanValues(goal),
        pace: "deadline",
        deadline_date: "2027-02-01",
      }),
    ).toEqual({ missed_day_policy: "catch_up", deadline_date: "2027-02-01" });
  });

  test("mentions earlier days only when something was carried", () => {
    expect(describeTodayQuota({ target_pages: 1, carried_pages: 0 })).toBe(
      "1 página",
    );
  });
});
