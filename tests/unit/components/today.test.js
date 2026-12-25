import { renderToStaticMarkup } from "react-dom/server";
import ChurchToday from "components/today/ChurchToday.jsx";
import ChurchWeek from "components/today/ChurchWeek.jsx";
import DayPlan from "components/today/DayPlan.jsx";
import IndulgenceCard from "components/today/IndulgenceCard.jsx";
import LiturgicalHero from "components/today/LiturgicalHero.jsx";
import liturgicalCalendar from "models/liturgical-calendar.js";
import { adaptItem } from "utils/liturgy.js";

const render = (element) => renderToStaticMarkup(element);
const item = (values) => ({
  id: values.title,
  period: "anytime",
  cue: null,
  link: null,
  auto_source: null,
  is_done: false,
  ...values,
});

describe("Home sections", () => {
  test("on Christmas Friday ask for Mass and lift the penance", () => {
    const day = liturgicalCalendar.getDay("2026-12-25");
    expect(render(<LiturgicalHero day={day} />)).toContain("Natal do Senhor");

    const html = render(
      <ChurchToday day={day} checks={["mass"]} onToggle={() => {}} />,
    );
    expect(html).toContain("Dia de preceito: Santa Missa");
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain("dispensa a penitência");
    expect(html).not.toContain("Penitência da sexta-feira");
  });

  test("stay out of the way on a day without obligations", () => {
    const day = liturgicalCalendar.getDay("2027-07-13");
    expect(render(<ChurchToday day={day} checks={[]} />)).toBe("");
    expect(render(<IndulgenceCard day={day} />)).toBe("");
  });

  test("announce the coming days of precept and indulgences", () => {
    const html = render(<ChurchWeek date="2026-12-27" />);
    expect(html).toContain("Santa Maria, Mãe de Deus");
    expect(html).toContain("Preceito");
    expect(html).toContain("Indulgência");
  });

  test("open the current period first and count what is done", () => {
    const html = render(
      <DayPlan
        today={{ date: "2027-04-07", hour: 9 }}
        onToggle={() => {}}
        onChange={() => {}}
        routine={{
          is_light_day: false,
          items: [
            item({ title: "Exame", period: "evening" }),
            item({ title: "Oferecimento", period: "morning", is_done: true }),
            item({ title: "Diário", period: "evening", auto_source: "diary" }),
          ],
        }}
      />,
    );
    expect(html).toContain("1 de 3");
    expect(html).toContain("Agora: manhã");
    expect(html.indexOf("Oferecimento")).toBeLessThan(html.indexOf("Exame"));
    // Automatic items are not tappable: 2 checkboxes for 3 items.
    expect(html.match(/role="checkbox"/g)).toHaveLength(2);
  });

  test("replace the Angelus with the Regina Caeli in Eastertide", () => {
    const angelus = item({ title: "Angelus", template_slug: "angelus" });
    expect(adaptItem(angelus, "2027-04-07").title).toBe("Regina Caeli");
    expect(adaptItem(angelus, "2027-07-07").title).toBe("Angelus");
  });
});
