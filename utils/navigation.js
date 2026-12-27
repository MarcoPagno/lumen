import {
  BookOpen,
  CalendarDays,
  Flame,
  GraduationCap,
  House,
  ListChecks,
  NotebookPen,
} from "lucide-react";

// Coloured in the menu and in the tabs when one of the seasons is near.
export const SEASONS_PAGE = "/tempos";

// The menu shows one entry per section; the pages of a section are the tabs at
// the top of each of them. `related` pages belong to it without having a tab.
export const SECTIONS = [
  { label: "Hoje", icon: House, pages: [{ href: "/", label: "Hoje" }] },
  {
    label: "Leitura",
    hint: "Ler agora, espirituais, metas",
    icon: BookOpen,
    pages: [
      { href: "/leituras", label: "Ler agora", feature: "read:reading" },
      {
        href: "/leituras/estou-lendo",
        label: "Estou lendo",
        feature: "read:book:self",
      },
      {
        href: "/leituras/espirituais",
        label: "Leituras espirituais",
        feature: "read:book:self",
      },
      { href: "/metas", label: "Metas", feature: "read:reading_goal:self" },
      {
        href: "/leituras/biblioteca",
        label: "Biblioteca",
        feature: "read:reading",
      },
      {
        href: "/leituras/historico",
        label: "Minhas leituras",
        feature: "read:reading_log:self",
      },
    ],
    related: ["/leituras/adicionar", "/leituras/espirituais/[slug]"],
  },
  {
    label: "Oração",
    hint: "Meditação, terço, exame",
    icon: Flame,
    pages: [
      { href: "/falar-com-deus", label: "Falar com Deus" },
      { href: "/oracoes", label: "Orações" },
    ],
  },
  {
    label: "Diário",
    icon: NotebookPen,
    pages: [
      { href: "/diario", label: "Diário", feature: "read:diary_entry:self" },
    ],
  },
  {
    label: "Estudos",
    hint: "Temas, perguntas, disputas, filosofia",
    icon: GraduationCap,
    pages: [
      { href: "/estudos", label: "Meus temas", feature: "read:topic:self" },
      {
        href: "/estudos/perguntas",
        label: "Grandes perguntas",
        feature: "read:topic:self",
      },
      {
        href: "/estudos/disputas",
        label: "Disputas",
        feature: "read:topic:self",
      },
      {
        href: "/estudos/obras",
        label: "Obras de filosofia",
        feature: "read:book:self",
      },
      {
        href: "/estudos/citacoes",
        label: "Citações",
        feature: "read:reading_log:self",
      },
    ],
    related: [
      "/estudos/perguntas/[question_id]",
      "/estudos/disputas/[disputation_id]",
      "/estudos/obras/[slug]",
      "/temas/novo",
      "/temas/[topic_id]/revisar",
    ],
  },
  {
    label: "Calendário",
    hint: "Preceitos e indulgências",
    icon: CalendarDays,
    pages: [{ href: "/calendario", label: "Calendário" }],
  },
  {
    label: "Minha rotina",
    hint: "Penitências, Quaresma e Advento",
    icon: ListChecks,
    pages: [
      { href: "/rotina", label: "Rotina", feature: "read:routine:self" },
      {
        href: "/penitencias",
        label: "Penitências",
        feature: "read:penance:self",
      },
      {
        href: SEASONS_PAGE,
        label: "Quaresma e Advento",
        feature: "read:routine:self",
      },
    ],
    related: ["/tempos/[text]"],
  },
];

export const ADMIN_PAGES = [
  {
    href: "/leituras/importar",
    label: "Importar leituras",
    feature: "create:reading_import",
  },
  { href: "/status", label: "Status", feature: "read:status:all" },
  { href: "/migrations", label: "Migrations", feature: "read:migration" },
];

export function filterPages(pages, user) {
  return pages.filter(
    ({ feature }) => !feature || user?.features?.includes(feature),
  );
}

export function getSections(user) {
  return SECTIONS.map((section) => ({
    ...section,
    pages: filterPages(section.pages, user),
  })).filter((section) => section.pages.length > 0);
}

export function isInSection(section, pathname) {
  return (
    section.pages.some(({ href }) => href === pathname) ||
    Boolean(section.related?.includes(pathname))
  );
}
