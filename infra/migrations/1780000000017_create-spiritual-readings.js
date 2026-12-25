exports.shorthands = undefined;

exports.up = (pgm) => {
  const id = {
    type: "uuid",
    primaryKey: true,
    default: pgm.func("gen_random_uuid()"),
  };
  const now = {
    type: "timestamptz",
    notNull: true,
    default: pgm.func("timezone('utc', now())"),
  };

  pgm.createTable("spiritual_readings", {
    id,
    user_id: { type: "uuid", notNull: true },
    book_slug: { type: "text", notNull: true },
    status: { type: "text", notNull: true, default: "active" },
    passages_read: { type: "integer", notNull: true, default: 0 },
    total_passages: { type: "integer", notNull: true },
    started_date: { type: "date", notNull: true },
    created_at: now,
    updated_at: now,
  });
  pgm.addConstraint("spiritual_readings", "spiritual_readings_book_unique", {
    unique: ["user_id", "book_slug"],
  });

  pgm.createTable("spiritual_reading_logs", {
    id,
    reading_id: {
      type: "uuid",
      notNull: true,
      references: "spiritual_readings",
      onDelete: "CASCADE",
    },
    passage_number: { type: "integer", notNull: true },
    log_date: { type: "date", notNull: true },
    created_at: now,
  });
  pgm.addConstraint("spiritual_reading_logs", "spiritual_reading_logs_unique", {
    unique: ["reading_id", "passage_number", "log_date"],
  });
};

exports.down = false;
