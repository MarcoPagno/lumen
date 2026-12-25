import Link from "next/link";
import { useRouter } from "next/router.js";
import { Button } from "#components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "src/components/ui/sheet";
import { useUser } from "hooks/useUser.js";

const groups = [
  {
    title: "Hoje",
    links: [
      { href: "/", label: "Hoje" },
      { href: "/rotina", label: "Minha rotina", feature: "read:routine:self" },
      { href: "/falar-com-deus", label: "Falar com Deus" },
      { href: "/diario", label: "Diário", feature: "read:diary_entry:self" },
    ],
  },
  {
    title: "Vida espiritual",
    links: [
      { href: "/calendario", label: "Calendário e indulgências" },
      { href: "/oracoes", label: "Orações" },
      {
        href: "/penitencias",
        label: "Penitências",
        feature: "read:penance:self",
      },
    ],
  },
  {
    title: "Leitura",
    links: [
      {
        href: "/metas",
        label: "Metas de leitura",
        feature: "read:reading_goal:self",
      },
      { href: "/leituras", label: "Leitura rápida", feature: "read:reading" },
      {
        href: "/leituras/biblioteca",
        label: "Biblioteca",
        feature: "read:reading",
      },
      {
        href: "/leituras/estou-lendo",
        label: "Estou lendo",
        feature: "read:book:self",
      },
      {
        href: "/leituras/historico",
        label: "Minhas leituras",
        feature: "read:reading_log:self",
      },
      {
        href: "/leituras/adicionar",
        label: "Adicionar leitura",
        feature: "create:reading",
      },
    ],
  },
  {
    title: "Estudo",
    links: [
      {
        href: "/temas/novo",
        label: "Estudar tema novo",
        feature: "create:topic",
      },
    ],
  },
  {
    title: "Administração",
    links: [
      {
        href: "/leituras/importar",
        label: "Importar leituras",
        feature: "create:reading_import",
      },
      { href: "/status", label: "Status", feature: "read:status:all" },
      { href: "/migrations", label: "Migrations", feature: "read:migration" },
    ],
  },
];

export default function Sidebar({ isOpen, onClose, isDark, onToggleDark }) {
  const router = useRouter();
  const { user } = useUser();

  const visibleGroups = groups
    .map((group) => ({
      ...group,
      links: group.links.filter(
        (link) => !link.feature || user?.features?.includes(link.feature),
      ),
    }))
    .filter((group) => group.links.length > 0);

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent
        side="left"
        className="w-72 flex flex-col gap-0 p-0"
        aria-describedby={undefined}
      >
        <SheetHeader className="p-4 border-b border-border">
          <SheetTitle asChild>
            <Link
              href="/"
              onClick={onClose}
              className="font-semibold text-lg hover:opacity-80 transition-opacity"
            >
              Lumen
            </Link>
          </SheetTitle>
        </SheetHeader>

        <nav className="flex flex-1 flex-col gap-4 overflow-y-auto p-2">
          {visibleGroups.map((group) => (
            <div key={group.title} className="flex flex-col gap-0.5">
              <p className="px-3 py-1 text-xs font-medium text-muted-foreground">
                {group.title}
              </p>
              {group.links.map((link) => {
                const isCurrent = router.pathname === link.href;
                return (
                  <Button
                    key={link.href}
                    asChild
                    variant={isCurrent ? "secondary" : "ghost"}
                    className="w-full justify-start"
                  >
                    <Link
                      href={link.href}
                      onClick={onClose}
                      aria-current={isCurrent ? "page" : undefined}
                    >
                      {link.label}
                    </Link>
                  </Button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-2 border-t border-border">
          <Button
            variant="ghost"
            className="w-full justify-start"
            onClick={onToggleDark}
          >
            {isDark ? "Modo claro" : "Modo escuro"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
