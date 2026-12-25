exports.shorthands = undefined;

exports.up = (pgm) => {
  pgm.createTable("penances", {
    id: {
      type: "uuid",
      primaryKey: true,
      default: pgm.func("gen_random_uuid()"),
    },
    user_id: { type: "uuid", notNull: true },
    type: { type: "text", notNull: true },
    description: { type: "text", notNull: true },
    reason: { type: "text", notNull: false },
    source: { type: "text", notNull: true },
    source_id: { type: "uuid", notNull: false },
    assigned_date: { type: "date", notNull: true },
    status: { type: "text", notNull: true, default: "pending" },
    completed_at: { type: "timestamptz", notNull: false },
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

  pgm.addConstraint("penances", "penances_source_unique", {
    unique: ["user_id", "source", "source_id", "assigned_date"],
  });
  pgm.createIndex("penances", ["user_id", "status"]);

  pgm.sql(`
    UPDATE users
    SET features = array_cat(
      features,
      ARRAY[
        'read:penance:self',
        'update:penance:self'
      ]::varchar[]
    )
    WHERE 'create:book' = ANY(features)
      AND NOT ('read:penance:self' = ANY(features));
  `);
};

exports.down = false;
