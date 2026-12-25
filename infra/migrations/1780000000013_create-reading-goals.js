exports.shorthands = undefined;

exports.up = (pgm) => {
  pgm.createTable("reading_goals", {
    id: {
      type: "uuid",
      primaryKey: true,
      default: pgm.func("gen_random_uuid()"),
    },
    user_id: { type: "uuid", notNull: true },
    book_id: {
      type: "uuid",
      notNull: false,
      references: "books",
      onDelete: "SET NULL",
    },
    title: { type: "text", notNull: true },
    total_pages: { type: "integer", notNull: true },
    pages_read: { type: "integer", notNull: true, default: 0 },
    start_date: { type: "date", notNull: true },
    deadline_date: { type: "date", notNull: true },
    status: { type: "text", notNull: true, default: "active" },
    created_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("timezone('utc', now())"),
    },
    updated_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("timezone('utc', now())"),
    },
  });

  pgm.createIndex("reading_goals", "user_id");

  pgm.createTable("reading_goal_logs", {
    id: {
      type: "uuid",
      primaryKey: true,
      default: pgm.func("gen_random_uuid()"),
    },
    goal_id: {
      type: "uuid",
      notNull: true,
      references: "reading_goals",
      onDelete: "CASCADE",
    },
    log_date: { type: "date", notNull: true },
    target_pages: { type: "integer", notNull: true },
    pages_read: { type: "integer", notNull: true, default: 0 },
    confirmed: { type: "boolean", notNull: true, default: false },
    confirmed_at: { type: "timestamptz", notNull: false },
    created_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("timezone('utc', now())"),
    },
    updated_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("timezone('utc', now())"),
    },
  });

  pgm.addConstraint("reading_goal_logs", "reading_goal_logs_goal_date_unique", {
    unique: ["goal_id", "log_date"],
  });
  pgm.createIndex("reading_goal_logs", "goal_id");

  pgm.sql(`
    UPDATE users
    SET features = array_cat(
      features,
      ARRAY[
        'create:reading_goal',
        'read:reading_goal:self',
        'update:reading_goal:self'
      ]::varchar[]
    )
    WHERE 'create:book' = ANY(features)
      AND NOT ('create:reading_goal' = ANY(features));
  `);
};

exports.down = false;
