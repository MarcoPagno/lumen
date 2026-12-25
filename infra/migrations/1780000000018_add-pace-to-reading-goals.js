exports.shorthands = undefined;

exports.up = (pgm) => {
  // A goal has either a deadline or a number of pages per day.
  pgm.alterColumn("reading_goals", "deadline_date", { notNull: false });
  pgm.addColumns("reading_goals", {
    pages_per_day: { type: "integer" },
    missed_day_policy: { type: "text", notNull: true, default: "readjust" },
    plan_start_date: {
      type: "date",
      notNull: true,
      default: pgm.func("CURRENT_DATE"),
    },
  });
  pgm.addColumns("reading_goal_logs", {
    carried_pages: { type: "integer", notNull: true, default: 0 },
  });
};

exports.down = false;
