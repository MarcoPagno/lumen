import { cn } from "#lib/utils";

export default function Card({ as: Tag = "section", className, ...props }) {
  return (
    <Tag
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-border bg-card p-4",
        className,
      )}
      {...props}
    />
  );
}

export function LoadError({ onRetry }) {
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 text-sm"
    >
      Não foi possível carregar.
      <button
        type="button"
        className="min-h-10 px-2 font-medium text-primary underline"
        onClick={() => onRetry()}
      >
        Tentar de novo
      </button>
    </div>
  );
}
