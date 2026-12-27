import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { useRouter } from "next/router";
import NavMenu from "components/NavMenu.jsx";
import SectionTabs from "components/SectionTabs.jsx";
import { useToday } from "hooks/useToday.js";
import { useUser } from "hooks/useUser.js";
import features from "models/features.json";
import { ADMIN_PAGES, SECTIONS } from "utils/navigation.js";

jest.mock("hooks/useToday.js");
jest.mock("next/router", () => ({ useRouter: jest.fn() }));
jest.mock("hooks/useUser.js");

const ACCOUNT_PAGES = /^\/(login|cadastro|_)/;

function listRoutes(directory = "pages", prefix = "") {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) {
      if (entry.name === "api") return [];
      return listRoutes(
        path.join(directory, entry.name),
        `${prefix}/${entry.name}`,
      );
    }
    const name = path.parse(entry.name).name;
    return name === "index" ? prefix || "/" : `${prefix}/${name}`;
  });
}

function renderAt(pathname, element, userFeatures = features) {
  useRouter.mockReturnValue({ pathname });
  useUser.mockReturnValue({
    user: userFeatures && { features: userFeatures },
  });
  return renderToStaticMarkup(element);
}

describe("Navigation", () => {
  test("reaches every page of the app, and only pages that exist", () => {
    const reachable = [
      ...SECTIONS.flatMap(({ pages, related = [] }) => [
        ...pages.map(({ href }) => href),
        ...related,
      ]),
      ...ADMIN_PAGES.map(({ href }) => href),
    ];
    const routes = listRoutes().filter((route) => !ACCOUNT_PAGES.test(route));
    expect([...reachable].sort()).toEqual([...routes].sort());
  });

  test("asks only for features that exist", () => {
    const used = [...SECTIONS.flatMap(({ pages }) => pages), ...ADMIN_PAGES]
      .map(({ feature }) => feature)
      .filter(Boolean);
    expect(features).toEqual(expect.arrayContaining(used));
  });

  test("marks the section of the current page", () => {
    const html = renderAt("/metas", <NavMenu />);
    expect(html.match(/aria-current/g)).toHaveLength(1);
    expect(html).toMatch(
      /aria-current="true"[^>]*href="\/leituras"|href="\/leituras"[^>]*aria-current="true"/,
    );
  });

  test("puts the season in evidence, in its colour, when it is near", () => {
    useToday.mockReturnValue({ date: "2027-02-03" });
    const near = renderAt("/", <NavMenu />);
    expect(near).toContain("Começa em 7 dias");
    expect(near).toContain('data-liturgical="violet"');

    useToday.mockReturnValue({ date: "2027-07-01" });
    const far = renderAt("/", <NavMenu />);
    expect(far).toContain("Quaresma e Advento");
    expect(far).not.toContain("data-liturgical");
  });

  test("keeps the seasons inside the routine, as a tab", () => {
    useToday.mockReturnValue({ date: "2027-02-03" });
    const tabs = renderAt("/rotina", <SectionTabs />);
    expect(tabs).toContain('href="/tempos"');
    expect(tabs).toContain('data-liturgical="violet"');
    expect(renderAt("/tempos", <NavMenu />)).not.toContain('href="/tempos"');
  });

  test("shows visitors only the public sections", () => {
    const html = renderAt("/", <NavMenu />, null);
    expect(html).toContain("Oração");
    expect(html).toContain("Calendário");
    expect(html).not.toContain("Leitura");
    expect(html).not.toContain("Administração");
  });

  test("shows tabs only where a section has several pages", () => {
    expect(renderAt("/metas", <SectionTabs />)).toContain("Biblioteca");
    expect(renderAt("/leituras/adicionar", <SectionTabs />)).toContain(
      "Biblioteca",
    );
    expect(renderAt("/diario", <SectionTabs />)).toBe("");
    expect(renderAt("/login", <SectionTabs />)).toBe("");
  });
});
