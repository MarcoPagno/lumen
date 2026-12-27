export default function QuoteText({ quote }) {
  const origin = [quote.author, quote.source].filter(Boolean).join(", ");

  return (
    <figure className="flex flex-col gap-2">
      <blockquote className="font-serif text-lg leading-relaxed whitespace-pre-line">
        “{quote.content}”
      </blockquote>
      {origin && (
        <figcaption className="text-sm text-muted-foreground">
          {origin}
        </figcaption>
      )}
    </figure>
  );
}
