import Link from "next/link";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "#lib/utils";

// The whole row does one thing: tick (`onToggle`), open what is under it
// (`onExpand`) or go to the activity that ticks it (`href`).
export default function CheckRow({
  isDone,
  title,
  detail,
  onToggle,
  onExpand,
  isExpanded,
  href,
  isLiturgical = false,
  tag,
  keepsTitle = false,
  children,
}) {
  const seasonColor = tag ? "violet" : undefined;
  const isAutomatic = Boolean(onExpand || href);
  const className =
    "flex min-h-12 flex-1 cursor-pointer items-start gap-3 py-3 text-left";
  const doneColors =
    isLiturgical || tag
      ? "border-liturgical bg-liturgical text-card"
      : "border-primary bg-primary text-primary-foreground";

  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
          isDone ? doneColors : "border-muted-foreground/70",
          isAutomatic && !isDone && "border-dashed",
        )}
      >
        {isDone && <Check className="size-4" strokeWidth={3} />}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block font-medium",
            isDone && !keepsTitle && "text-muted-foreground",
          )}
        >
          {title}
          {isAutomatic && (
            <span className="sr-only">
              {isDone ? " (feito)" : " (a fazer)"}
            </span>
          )}
        </span>
        {tag && (
          <span className="mr-2 inline-block rounded-full bg-liturgical-soft px-2.5 py-0.5 text-xs font-medium text-liturgical">
            {tag}
          </span>
        )}
        {detail && (
          <span className="block text-sm text-muted-foreground">{detail}</span>
        )}
      </span>
    </>
  );

  if (href) {
    return (
      <li data-liturgical={seasonColor}>
        <Link href={href} className={className}>
          {content}
          <ChevronRight aria-hidden="true" className="mt-1 size-5 shrink-0" />
        </Link>
      </li>
    );
  }

  if (onExpand) {
    return (
      <li data-liturgical={seasonColor} className="flex flex-col">
        <button
          type="button"
          aria-expanded={isExpanded}
          className={className}
          onClick={onExpand}
        >
          {content}
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "mt-1 size-5 shrink-0 transition",
              isExpanded && "rotate-180",
            )}
          />
        </button>
        {isExpanded && <div className="mb-3 ml-9">{children}</div>}
      </li>
    );
  }

  return (
    <li data-liturgical={seasonColor} className="flex items-start gap-2">
      {onToggle ? (
        <button
          type="button"
          role="checkbox"
          aria-checked={isDone}
          className={className}
          onClick={onToggle}
        >
          {content}
        </button>
      ) : (
        <div className="flex-1 py-3">
          <p className="font-medium">{title}</p>
          <p className="text-sm text-muted-foreground">{detail}</p>
        </div>
      )}
      {children}
    </li>
  );
}
