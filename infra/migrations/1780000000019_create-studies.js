exports.shorthands = undefined;

exports.up = (pgm) => {
  const id = {
    type: "uuid",
    primaryKey: true,
    default: pgm.func("gen_random_uuid()"),
  };
  const userId = { type: "uuid", notNull: true };
  const now = {
    type: "timestamptz",
    notNull: true,
    default: pgm.func("timezone('utc', now())"),
  };

  // `slug` points to one of the suggested questions; the user's own have none.
  pgm.createTable("questions", {
    id,
    user_id: userId,
    slug: { type: "text" },
    title: { type: "text", notNull: true },
    themes: { type: "text[]", notNull: true, default: "{}" },
    next_answer_date: { type: "date", notNull: true },
    archived_at: { type: "timestamptz" },
    created_at: now,
    updated_at: now,
  });
  pgm.addConstraint("questions", "questions_user_slug_unique", {
    unique: ["user_id", "slug"],
  });

  pgm.createTable("question_answers", {
    id,
    question_id: {
      type: "uuid",
      notNull: true,
      references: "questions",
      onDelete: "CASCADE",
    },
    answer_date: { type: "date", notNull: true },
    content: { type: "text", notNull: true },
    reflection: { type: "text" },
    created_at: now,
    updated_at: now,
  });
  pgm.addConstraint("question_answers", "question_answers_day_unique", {
    unique: ["question_id", "answer_date"],
  });

  pgm.createTable("disputations", {
    id,
    user_id: userId,
    title: { type: "text", notNull: true },
    objections: { type: "jsonb", notNull: true, default: "[]" },
    contrary: { type: "text" },
    answer: { type: "text" },
    completed_date: { type: "date" },
    created_at: now,
    updated_at: now,
  });
  pgm.createIndex("disputations", "user_id");

  pgm.createTable("quotes", {
    id,
    user_id: userId,
    content: { type: "text", notNull: true },
    author: { type: "text" },
    source: { type: "text" },
    created_at: now,
  });
  pgm.createIndex("quotes", "user_id");
};

exports.down = false;
