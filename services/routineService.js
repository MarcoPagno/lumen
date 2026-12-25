import { sendJSON } from "utils/fetcher.js";

const BASE_URL = "/api/v1/routine";

const routineService = {
  createItem: (item) => sendJSON(`${BASE_URL}/items`, "POST", item),
  updateItem: (itemId, changes) =>
    sendJSON(`${BASE_URL}/items/${itemId}`, "PATCH", changes),
  removeItem: (itemId) => sendJSON(`${BASE_URL}/items/${itemId}`, "DELETE"),
  setCheck: (check) => sendJSON(`${BASE_URL}/checks`, "POST", check),
  updateSettings: (settings) =>
    sendJSON(`${BASE_URL}/settings`, "PATCH", settings),
};

export default routineService;
