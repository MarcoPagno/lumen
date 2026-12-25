import Link from "next/link";
import { useRouter } from "next/router";
import { ChevronDown, Moon, Settings, Sun } from "lucide-react";
import { cn } from "#lib/utils";
import { useToday } from "hooks/useToday.js";
import { useUser } from "hooks/useUser.js";
import {
  ADMIN_PAGES,
  filterPages,
  getSections,
  isInSection,
} from "utils/navigation.js";
import { describeCountdown, getHighlightedSeason } from "utils/seasons.js";

const ROW =
  "flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left text-base transition-colors hover:bg-muted";
const CURRENT_ROW = "bg-primary/10 font-medium text-primary";

export default function NavMenu({ isDark, onToggleDark, onNavigate }) {
  const { pathname } = useRouter();
  const { user } = useUser();
  const today = useToday();
  const season = today && getHighlightedSeason(today.date);
  const adminPages = filterPages(ADMIN_PAGES, user);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <nav
        aria-label="Principal"
        className="flex flex-1 flex-col gap-1 overflow-y-auto p-3"
      >
        {getSections(user).map((section) => {
          const isCurrent = isInSection(section, pathname);
          const isHighlighted = section.key === "season" && Boolean(season);
          const Icon = section.icon;
          return (
            <Link
              key={section.label}
              href={section.pages[0].href}
              onClick={onNavigate}
              aria-current={isCurrent ? "true" : undefined}
              data-liturgical={isHighlighted ? "violet" : undefined}
              className={cn(
                ROW,
                isCurrent && CURRENT_ROW,
                isHighlighted &&
                  "bg-liturgical-soft font-medium text-liturgical ring-1 ring-liturgical/40",
              )}
            >
              <Icon aria-hidden="true" className="size-5 shrink-0" />
              <span>
                <span className="block">
                  {isHighlighted ? season.name : section.label}
                </span>
                {section.hint && (
                  <span className="block text-sm font-normal text-muted-foreground">
                    {isHighlighted
                      ? describeCountdown(season, today.date)
                      : section.hint}
                  </span>
                )}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="flex flex-col gap-1 border-t border-border p-3">
        {adminPages.length > 0 && (
          <details
            className="group"
            open={adminPages.some(({ href }) => href === pathname)}
          >
            <summary className={cn(ROW, "list-none")}>
              <Settings aria-hidden="true" className="size-5 shrink-0" />
              <span className="flex-1">Administração</span>
              <ChevronDown
                aria-hidden="true"
                className="size-4 transition group-open:rotate-180"
              />
            </summary>
            {adminPages.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                onClick={onNavigate}
                aria-current={href === pathname ? "page" : undefined}
                className={cn(ROW, "pl-11", href === pathname && CURRENT_ROW)}
              >
                {label}
              </Link>
            ))}
          </details>
        )}
        <button type="button" className={ROW} onClick={onToggleDark}>
          {isDark ? (
            <Sun aria-hidden="true" className="size-5 shrink-0" />
          ) : (
            <Moon aria-hidden="true" className="size-5 shrink-0" />
          )}
          {isDark ? "Modo claro" : "Modo escuro"}
        </button>
      </div>
    </div>
  );
}
