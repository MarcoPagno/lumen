import useSWR from "swr";
import Card from "components/Card.jsx";
import CheckRow from "components/today/CheckRow.jsx";
import localDate from "infra/date.js";
import routineService from "services/routineService.js";
import { fetchAPI } from "utils/fetcher.js";
import { adaptItem } from "utils/liturgy.js";

export default function ForgottenYesterday({ date, onChange }) {
  const yesterday = localDate.addDays(date, -1);
  const { data, mutate } = useSWR(
    `/api/v1/routine?date=${yesterday}`,
    fetchAPI,
  );
  const items = (data?.items ?? []).filter(
    (item) => !item.auto_source && !item.is_done,
  );

  if (items.length === 0) return null;

  async function markDone(item) {
    const response = await routineService.setCheck({
      item_id: item.id,
      is_done: true,
      date: yesterday,
    });
    if (response.ok) {
      await Promise.all([mutate(), onChange()]);
    } else {
      window.alert("Não foi possível salvar. Verifique sua conexão.");
    }
  }

  return (
    <Card className="py-2">
      <details>
        <summary className="min-h-10 cursor-pointer py-2 font-medium">
          Fez algo ontem e esqueceu de marcar?
        </summary>
        <ul className="flex flex-col">
          {items.map((item) => (
            <CheckRow
              key={item.id}
              title={adaptItem(item, yesterday).title}
              isDone={false}
              onToggle={() => markDone(item)}
            />
          ))}
        </ul>
      </details>
    </Card>
  );
}
