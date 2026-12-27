import { renderToStaticMarkup } from "react-dom/server";
import { useRouter } from "next/router";
import { SWRConfig } from "swr";
import DisputaPage from "pages/estudos/disputas/[disputation_id].js";
import DisputasPage from "pages/estudos/disputas/index.js";
import EstudosPage from "pages/estudos/index.js";
import PerguntaPage from "pages/estudos/perguntas/[question_id].js";
import PerguntasPage from "pages/estudos/perguntas/index.js";
import NovoTemaPage from "pages/temas/novo.js";
import { DueQuestion } from "components/today/StudyToday.jsx";
import { useToday } from "hooks/useToday.js";
import { getStudyUrl } from "utils/study.js";

jest.mock("hooks/useToday.js");
jest.mock("next/router", () => ({ useRouter: jest.fn() }));

function render(element, { fallback = {}, query = {} } = {}) {
  useToday.mockReturnValue({ date: "2027-03-10", hour: 9 });
  useRouter.mockReturnValue({ query, isReady: true, push: jest.fn() });
  return renderToStaticMarkup(
    <SWRConfig value={{ fallback }}>{element}</SWRConfig>,
  );
}

const question = {
  id: "q",
  title: "Somos livres?",
  themes: [],
  next_answer_date: "2027-03-01",
  answer_dates: ["2026-12-01"],
  is_due: true,
  is_answered_today: false,
  answers: [],
};

describe("Studies", () => {
  test("topics are split by what to do with them", () => {
    const topic = { status: "active", source: "Fonte secreta" };
    const html = render(<EstudosPage />, {
      fallback: {
        "/api/v1/topics": [
          { ...topic, id: "a", title: "A", next_review_date: "2027-03-10" },
          { ...topic, id: "b", title: "B", next_review_date: "2027-03-14" },
          { ...topic, id: "c", title: "C", status: "completed" },
        ],
      },
    });
    expect(html).toContain('href="/temas/a/revisar"');
    expect(html).not.toContain('href="/temas/b/revisar"');
    expect(html).toContain("Volta em 14 de março de 2027");
    expect(html).toContain("Ver minhas explicações");
    expect(html).not.toContain("Fonte secreta");
  });

  test("a new topic comes filled in from the reading", () => {
    const url = getStudyUrl({ title: "Críton", source: "Platão, Críton" });
    const query = Object.fromEntries(new URL(url, "http://x").searchParams);
    const html = render(<NovoTemaPage />, { query });
    expect(html).toContain('value="Críton"');
    expect(html).toContain('value="Platão, Críton"');
  });

  test("a question that came back asks before showing anything", () => {
    const html = render(<PerguntaPage />, {
      query: { question_id: "q" },
      fallback: { "/api/v1/questions/q": question },
    });
    expect(html).toContain("O que você pensa hoje");
    expect(html).toContain("aparecem depois que você escrever a nova");
  });

  test("after answering, the answers can be compared", () => {
    const html = render(<PerguntaPage />, {
      query: { question_id: "q" },
      fallback: {
        "/api/v1/questions/q": {
          ...question,
          is_due: false,
          is_answered_today: true,
          answers: [
            { id: "2", answer_date: "2027-03-10", content: "Nova" },
            { id: "1", answer_date: "2026-12-01", content: "Velha" },
          ],
        },
      },
    });
    expect(html).toContain("O que mudou, e por quê?");
    expect(html).toContain("Velha");
  });

  test("the home shows only questions that came back", () => {
    const renderHomeCard = (values) =>
      render(<DueQuestion />, {
        fallback: {
          "/api/v1/questions": {
            questions: [{ ...question, ...values }],
            suggestions: [],
          },
        },
      });
    expect(renderHomeCard({})).toContain("Somos livres?");
    expect(renderHomeCard({ is_due: false })).toBe("");
    expect(renderHomeCard({ answer_dates: [] })).toBe("");
  });

  test("lists suggestions of questions and disputations", () => {
    const questions = render(<PerguntasPage />, {
      fallback: {
        "/api/v1/questions": {
          questions: [question],
          suggestions: [{ slug: "verdade", title: "O que é a verdade?" }],
        },
      },
    });
    expect(questions).toContain("Está na hora de responder de novo");
    expect(questions).toContain("O que é a verdade?");

    const disputations = render(<DisputasPage />, {
      fallback: { "/api/v1/disputations": [], "/api/v1/routine/items": [] },
    });
    expect(disputations).toContain("Lembrar todo sábado na rotina");
    expect(disputations).toContain("Se a virtude pode ser ensinada");
  });

  test("a disputation is a form as a draft and a text once finished", () => {
    const disputation = {
      id: "d",
      title: "Se a verdade é relativa",
      objections: [{ text: "Tudo é relativo.", reply: "Inclusive isso?" }],
      contrary: null,
      answer: "Não.",
      completed_date: null,
    };
    const renderWith = (values) =>
      render(<DisputaPage />, {
        query: { disputation_id: "d" },
        fallback: { "/api/v1/disputations/d": { ...disputation, ...values } },
      });
    expect(renderWith({})).toContain("Salvar rascunho");
    const finished = renderWith({ completed_date: "2027-03-06" });
    expect(finished).toContain("Concluída em 6 de março de 2027");
    expect(finished).not.toContain("<textarea");
  });
});
