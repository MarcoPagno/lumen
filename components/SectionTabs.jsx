import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { cn } from "#lib/utils";
import { useToday } from "hooks/useToday.js";
import { useUser } from "hooks/useUser.js";
import { getSections, isInSection, SEASONS_PAGE } from "utils/navigation.js";
import { getHighlightedSeason } from "utils/seasons.js";

export default function SectionTabs() {
  const { pathname } = useRouter();
  const { user } = useUser();
  const today = useToday();
  const season = today && getHighlightedSeason(today.date);
  const listRef = useRef(null);
  const section = getSections(user).find((current) =>
    isInSection(current, pathname),
  );

  // On a phone the tabs may not all fit: bring the current one into sight.
  useEffect(() => {
    const list = listRef.current;
    const current = list?.querySelector("[aria-current]");
    if (!current) return;
    list.scrollLeft =
      current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2;
  }, [pathname]);

  if (!section || section.pages.length < 2) return null;

  return (
    <nav
      ref={listRef}
      aria-label={section.label}
      className="relative -mx-4 mb-6 flex gap-1 overflow-x-auto border-b border-border px-4"
    >
      {section.pages.map(({ href, label }) => {
        const isCurrent = href === pathname;
        const isInSeason = season && href === SEASONS_PAGE;
        return (
          <Link
            key={href}
            href={href}
            aria-current={isCurrent ? "page" : undefined}
            data-liturgical={isInSeason ? "violet" : undefined}
            className={cn(
              "flex min-h-11 shrink-0 items-center border-b-2 px-3 text-sm whitespace-nowrap",
              isCurrent
                ? "border-primary font-medium text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground",
              isInSeason && "font-medium text-liturgical",
              isInSeason && isCurrent && "border-liturgical",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
