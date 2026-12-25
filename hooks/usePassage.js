import useSWR, { useSWRConfig } from "swr";
import spiritualBookService from "services/spiritualBookService.js";
import { fetchAPI } from "utils/fetcher.js";

const RELATED_KEYS = ["/api/v1/spiritual-books", "/api/v1/routine"];

// The date is part of the key, so that a new day brings the next passage.
export function usePassage(slug, date, number) {
  const { mutate: mutateAll } = useSWRConfig();
  const url = `/api/v1/spiritual-books/${slug}/passage${number ? `?number=${number}` : ""}`;
  const {
    data: passage,
    error,
    mutate,
  } = useSWR(slug && date ? [url, date] : null, ([key]) => fetchAPI(key), {
    revalidateOnFocus: false,
  });

  async function setRead(isRead) {
    const response = await spiritualBookService.setRead(
      slug,
      passage.number,
      isRead,
    );
    if (response.ok) {
      await mutate({ ...passage, is_read: isRead, can_undo: isRead }, false);
      mutateAll(
        (key) =>
          typeof key === "string" &&
          RELATED_KEYS.some((related) => key.startsWith(related)),
      );
    }
    return response.ok;
  }

  return { passage, error, retry: () => mutate(), setRead };
}
