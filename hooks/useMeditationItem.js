import useSWR from "swr";
import { useUser } from "hooks/useUser.js";
import routineService from "services/routineService.js";
import { fetchAPI } from "utils/fetcher.js";

const TEMPLATE_SLUG = "meditacao";

// The meditation as an item of today's routine: `null` when it isn't part of
// it. Being read and being ticked are the same thing.
export function useMeditationItem(date) {
  const { user } = useUser();
  const { data, mutate } = useSWR(
    date && user?.features?.includes("read:routine:self")
      ? `/api/v1/routine?date=${date}`
      : null,
    fetchAPI,
  );
  const item =
    data?.items.find(({ template_slug }) => template_slug === TEMPLATE_SLUG) ??
    null;

  async function setRead(isRead) {
    const response = await routineService.setCheck({
      item_id: item.id,
      is_done: isRead,
      date,
    });
    await mutate();
    return response.ok;
  }

  return { item, setRead };
}
