import { sendJSON } from "utils/fetcher.js";

const studyService = {
  createQuestion: (question) => sendJSON("/api/v1/questions", "POST", question),
  answerQuestion: (questionId, content) =>
    sendJSON(`/api/v1/questions/${questionId}/answers`, "POST", { content }),
  reflectOnQuestion: (questionId, reflection) =>
    sendJSON(`/api/v1/questions/${questionId}/answers`, "PATCH", {
      reflection,
    }),
  archiveQuestion: (questionId) =>
    sendJSON(`/api/v1/questions/${questionId}`, "DELETE"),
  createDisputation: (title) =>
    sendJSON("/api/v1/disputations", "POST", { title }),
  updateDisputation: (disputationId, changes) =>
    sendJSON(`/api/v1/disputations/${disputationId}`, "PATCH", changes),
  removeDisputation: (disputationId) =>
    sendJSON(`/api/v1/disputations/${disputationId}`, "DELETE"),
  createQuote: (quote) => sendJSON("/api/v1/quotes", "POST", quote),
  removeQuote: (quoteId) => sendJSON(`/api/v1/quotes/${quoteId}`, "DELETE"),
};

export default studyService;
