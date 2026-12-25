import { sendJSON } from "utils/fetcher.js";

const BASE_URL = "/api/v1/spiritual-books";

const spiritualBookService = {
  start: (slug) =>
    sendJSON(`${BASE_URL}/${slug}`, "PATCH", { status: "active" }),
  pause: (slug) =>
    sendJSON(`${BASE_URL}/${slug}`, "PATCH", { status: "paused" }),
  setRead: (slug, number, isRead) =>
    sendJSON(`${BASE_URL}/${slug}/passage`, "PATCH", {
      number,
      is_read: isRead,
    }),
};

export default spiritualBookService;
