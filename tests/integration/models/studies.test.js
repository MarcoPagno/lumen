import orchestrator from "tests/orchestrator.js";
import database from "infra/database.js";
import disputationModel from "models/disputation.js";
import questionModel from "models/question.js";
import quoteModel from "models/quote.js";
import routineModel from "models/routine.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

async function createUserId() {
  const { user } = await orchestrator.createUserActivateAndReturnSession();
  return user.id;
}

describe("Great questions", () => {
  // Moves the answers and the next date to the past.
  async function letMonthsPass(questionId, months) {
    await database.query({
      text: `UPDATE question_answers SET answer_date = answer_date - make_interval(months => $2) WHERE question_id = $1;`,
      values: [questionId, months],
    });
    await database.query({
      text: `UPDATE questions SET next_answer_date = next_answer_date - make_interval(months => $2) WHERE id = $1;`,
      values: [questionId, months],
    });
  }

  test("hides the earlier answer until a new one is written", async () => {
    const userId = await createUserId();
    const { id, is_due } = await questionModel.create(userId, {
      slug: "liberdade",
    });
    expect(is_due).toBe(true);

    const first = await questionModel.answer(userId, id, { content: "Sim." });
    expect(first).toMatchObject({ is_due: false, is_answered_today: true });
    expect(first.answers).toHaveLength(1);

    await letMonthsPass(id, 4);
    const later = await questionModel.findOne(userId, id);
    expect(later).toMatchObject({ is_due: true, answers: [] });
    expect(later.answer_dates).toHaveLength(1);
    await expect(
      questionModel.reflect(userId, id, { reflection: "Mudei." }),
    ).rejects.toThrow("Answer the question before comparing");

    const second = await questionModel.answer(userId, id, { content: "Não." });
    expect(second.answers.map(({ content }) => content)).toEqual([
      "Não.",
      "Sim.",
    ]);
    const compared = await questionModel.reflect(userId, id, {
      reflection: "Mudei.",
    });
    expect(compared.answers[0].reflection).toBe("Mudei.");
  });

  test("comes back later and later; correcting today's answer counts once", async () => {
    const userId = await createUserId();
    const { id } = await questionModel.create(userId, {
      title: "Por que ler?",
    });
    const monthsAhead = async (months) => {
      const result = await database.query({
        text: `SELECT to_char($1::date + make_interval(months => $2), 'YYYY-MM-DD') AS date;`,
        values: [orchestrator.addDays(0), months],
      });
      return result.rows[0].date;
    };

    await questionModel.answer(userId, id, { content: "Primeira" });
    const corrected = await questionModel.answer(userId, id, { content: "1ª" });
    expect(corrected.answers).toHaveLength(1);
    expect(corrected.next_answer_date).toBe(await monthsAhead(3));

    await letMonthsPass(id, 3);
    const second = await questionModel.answer(userId, id, { content: "2ª" });
    expect(second.next_answer_date).toBe(await monthsAhead(6));
  });

  test("put aside and taken back, it keeps the answers", async () => {
    const userId = await createUserId();
    const { id } = await questionModel.create(userId, { slug: "beleza" });
    await questionModel.answer(userId, id, { content: "Harmonia." });
    await questionModel.archive(userId, id);

    const list = await questionModel.findAllByUser(userId);
    expect(list.questions).toEqual([]);
    expect(list.suggestions.map(({ slug }) => slug)).toContain("beleza");

    const again = await questionModel.create(userId, { slug: "beleza" });
    expect(again).toMatchObject({ id, answers: [{ content: "Harmonia." }] });
  });

  test("belongs to one user, and rejects invalid ones", async () => {
    const { id } = await questionModel.create(await createUserId(), {
      slug: "mal",
    });
    const stranger = await createUserId();
    await expect(questionModel.findOne(stranger, id)).rejects.toThrow(
      "Question not found",
    );
    await expect(questionModel.findOne(stranger, "x")).rejects.toThrow(
      "Question not found",
    );
    await expect(
      questionModel.create(stranger, { slug: "outra" }),
    ).rejects.toThrow("Unknown question");
    await expect(
      questionModel.create(stranger, { title: "Por quê?", themes: ["x"] }),
    ).rejects.toThrow("Unknown theme");
  });
});

describe("Disputations", () => {
  const complete = {
    objections: [{ text: "Tudo é relativo.", reply: "Inclusive isso?" }],
    answer: "Não depende.",
    is_finished: true,
  };

  test("accepts a half done draft, but only finishes a complete one", async () => {
    const userId = await createUserId();
    const { id } = await disputationModel.create(userId, {
      title: "Se a verdade é relativa",
    });

    const draft = await disputationModel.update(userId, id, {
      objections: [
        { text: "Tudo é relativo.", reply: "" },
        { text: " ", reply: "" },
      ],
    });
    expect(draft.objections).toEqual([{ text: "Tudo é relativo.", reply: "" }]);
    expect(draft.completed_date).toBeNull();

    await expect(
      disputationModel.update(userId, id, {
        answer: "Não.",
        is_finished: true,
      }),
    ).rejects.toThrow("The disputation is incomplete");

    const finished = await disputationModel.update(userId, id, complete);
    expect(finished.completed_date).toBe(orchestrator.addDays(0));
    await expect(
      disputationModel.update(userId, id, { objections: [] }),
    ).rejects.toThrow("The disputation is incomplete");
    await expect(
      disputationModel.findOne(await createUserId(), id),
    ).rejects.toThrow("Disputation not found");
  });

  test("ticks the weekly item for seven days", async () => {
    const userId = await createUserId();
    await routineModel.createItem(userId, { template_slug: "disputa" });
    await database.query({
      text: `UPDATE routine_items SET weekdays = '{0,1,2,3,4,5,6}' WHERE user_id = $1 AND template_slug = 'disputa';`,
      values: [userId],
    });
    const isDone = async () => {
      const { items } = await routineModel.getDay(userId);
      return items.find((item) => item.template_slug === "disputa").is_done;
    };
    const finishDaysAgo = (id, days) =>
      database.query({
        text: `UPDATE disputations SET completed_date = $2 WHERE id = $1;`,
        values: [id, orchestrator.addDays(-days)],
      });

    expect(await isDone()).toBe(false);
    const { id } = await disputationModel.create(userId, {
      title: "Se a verdade é relativa",
    });
    await disputationModel.update(userId, id, complete);
    expect(await isDone()).toBe(true);
    await finishDaysAgo(id, 6);
    expect(await isDone()).toBe(true);
    await finishDaysAgo(id, 7);
    expect(await isDone()).toBe(false);
  });
});

describe("Quotes", () => {
  test("are kept, listed and removed only by their owner", async () => {
    const userId = await createUserId();
    const quote = await quoteModel.create(userId, {
      content: "  Conhece-te a ti mesmo. ",
      author: "",
      source: "Delfos",
    });
    expect(quote).toMatchObject({
      content: "Conhece-te a ti mesmo.",
      author: null,
      source: "Delfos",
    });
    await expect(
      quoteModel.remove(await createUserId(), quote.id),
    ).rejects.toThrow("Quote not found");

    await quoteModel.remove(userId, quote.id);
    expect(await quoteModel.findAllByUser(userId)).toEqual([]);
    expect(await quoteModel.findForToday(userId)).toBeNull();
    await expect(quoteModel.create(userId, { content: "a" })).rejects.toThrow(
      "Quote must have between",
    );
  });
});
