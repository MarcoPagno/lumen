exports.shorthands = undefined;

exports.up = (pgm) => {
  pgm.addColumns("routine_items", {
    season: { type: "text" },
    end_date: { type: "date" },
  });
};

exports.down = false;
