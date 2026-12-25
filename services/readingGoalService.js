import { sendJSON } from "utils/fetcher.js";

const BASE_URL = "/api/v1/reading-goals";

const readingGoalService = {
  createGoal: (goal) => sendJSON(BASE_URL, "POST", goal),
  updateGoal: (goalId, changes) =>
    sendJSON(`${BASE_URL}/${goalId}`, "PATCH", changes),
  logProgress: (goalId, pagesRead, logDate) =>
    sendJSON(`${BASE_URL}/${goalId}/logs`, "POST", {
      pages_read: pagesRead,
      log_date: logDate,
    }),
};

export default readingGoalService;
