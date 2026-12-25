import useSWR from "swr";
import Link from "next/link";
import { LoadError } from "components/Card.jsx";
import PenanceCard from "components/today/PenanceCard.jsx";
import { fetchAPI } from "utils/fetcher.js";
import { formatShortDate } from "utils/dates.js";

export default function PenitenciasPage() {
  const { data, error, isLoading, mutate } = useSWR(
    "/api/v1/penances",
    fetchAPI,
  );
  const pending = data?.filter((penance) => penance.status === "pending") ?? [];
  const past = data?.filter((penance) => penance.status !== "pending") ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Penitências</h1>
        <p className="text-sm text-muted-foreground">
          Aparecem quando uma meta de leitura fica para trás, ou quando falha um
          compromisso em que você{" "}
          <Link href="/rotina" className="underline">
            pediu penitência
          </Link>
          . São propostas suas, não obrigações da Igreja nem a penitência da
          confissão. Se pesarem demais, dispense e converse com seu confessor.
        </p>
      </div>

      {isLoading && <p className="text-muted-foreground">Carregando...</p>}
      {error && <LoadError onRetry={mutate} />}
      {data && pending.length === 0 && (
        <p className="text-muted-foreground">Nada pendente. Deo gratias.</p>
      )}

      {pending.map((penance) => (
        <PenanceCard key={penance.id} penance={penance} onChange={mutate} />
      ))}

      {past.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-medium">Anteriores</h2>
          <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card">
            {past.map((penance) => (
              <li
                key={penance.id}
                className="flex items-start justify-between gap-3 px-4 py-3 text-sm"
              >
                <span>{penance.description}</span>
                <span className="shrink-0 text-muted-foreground">
                  {penance.status === "done" ? "cumprida" : "dispensada"},{" "}
                  {formatShortDate(penance.assigned_date)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

PenitenciasPage.title = "Penitências";
