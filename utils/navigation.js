import {
  BookOpen,
  CalendarDays,
  Flame,
  GraduationCap,
  House,
  ListChecks,
  NotebookPen,
  Sprout,
} from "lucide-react";

// The menu shows one entry per section; the pages of a section are the tabs at
// the top of each of them. `related` pages belong to it without having a tab.
export const SECTIONS = [
  { label: "Hoje", icon: House, pages: [{ href: "/", label: "Hoje" }] },
  {
    key: "season",
    label: "Quaresma e Advento",
    hint: "Oferecimentos e leituras",
    icon: Sprout,
    pages: [
      {
        href: "/tempos",
        label: "Quaresma e Advento",
        feature: "read:routine:self",
      },
    ],
    related: ["/tempos/[text]"],
  },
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
    label: "Estudar tema novo",
    icon: GraduationCap,
    pages: [
      {
        href: "/temas/novo",
        label: "Estudar tema novo",
        feature: "create:topic",
      },
    ],
    related: ["/temas/[topic_id]/revisar"],
  },
  {
    label: "Calendário",
    hint: "Preceitos e indulgências",
    icon: CalendarDays,
    pages: [{ href: "/calendario", label: "Calendário" }],
  },
  {
    label: "Minha rotina",
    hint: "Editar a lista, penitências",
    icon: ListChecks,
    pages: [
      { href: "/rotina", label: "Rotina", feature: "read:routine:self" },
      {
        href: "/penitencias",
        label: "Penitências",
        feature: "read:penance:self",
      },
    ],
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
