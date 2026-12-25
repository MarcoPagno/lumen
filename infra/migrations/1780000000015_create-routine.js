exports.shorthands = undefined;

exports.up = (pgm) => {
  const id = {
    type: "uuid",
    primaryKey: true,
    default: pgm.func("gen_random_uuid()"),
  };
  const timestamps = {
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
  };

  pgm.createTable("routine_items", {
    id,
    user_id: { type: "uuid", notNull: true },
    template_slug: { type: "text" },
    title: { type: "text", notNull: true },
    cue: { type: "text" },
    period: { type: "text", notNull: true, default: "anytime" },
    weekdays: {
      type: "integer[]",
      notNull: true,
      default: pgm.func("'{0,1,2,3,4,5,6}'::integer[]"),
    },
    due_date: { type: "date" },
    link: { type: "text" },
    auto_source: { type: "text" },
    is_essential: { type: "boolean", notNull: true, default: false },
    penance_since: { type: "date" },
    position: { type: "integer", notNull: true, default: 100 },
    start_date: { type: "date", notNull: true },
    archived_date: { type: "date" },
    ...timestamps,
  });
  pgm.createIndex("routine_items", "user_id");
  pgm.addConstraint("routine_items", "routine_items_template_unique", {
    unique: ["user_id", "template_slug"],
  });

  pgm.createTable("routine_checks", {
    id,
    item_id: {
      type: "uuid",
      notNull: true,
      references: "routine_items",
      onDelete: "CASCADE",
    },
    check_date: { type: "date", notNull: true },
    ...timestamps,
  });
  pgm.addConstraint("routine_checks", "routine_checks_item_date_unique", {
    unique: ["item_id", "check_date"],
  });

  pgm.createTable("obligation_checks", {
    id,
    user_id: { type: "uuid", notNull: true },
    obligation_key: { type: "text", notNull: true },
    check_date: { type: "date", notNull: true },
    ...timestamps,
  });
  pgm.addConstraint("obligation_checks", "obligation_checks_unique", {
    unique: ["user_id", "obligation_key", "check_date"],
  });

  pgm.createTable("routine_light_days", {
    id,
    user_id: { type: "uuid", notNull: true },
    light_date: { type: "date", notNull: true },
    ...timestamps,
  });
  pgm.addConstraint("routine_light_days", "routine_light_days_unique", {
    unique: ["user_id", "light_date"],
  });

  pgm.createTable("routine_settings", {
    user_id: { type: "uuid", primaryKey: true },
    weekly_focus: { type: "text" },
    weekly_focus_cue: { type: "text" },
    weekly_focus_week: { type: "date" },
    last_confession_date: { type: "date" },
    confession_interval_days: { type: "integer", notNull: true, default: 30 },
    ...timestamps,
  });

  pgm.sql(`
    UPDATE users
    SET features = array_cat(
      features,
      ARRAY['read:routine:self', 'update:routine:self']::varchar[]
    )
    WHERE 'create:book' = ANY(features)
      AND NOT ('read:routine:self' = ANY(features));
  `);
};

exports.down = false;
