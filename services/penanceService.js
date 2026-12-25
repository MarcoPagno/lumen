import { sendJSON } from "utils/fetcher.js";

const penanceService = {
  updatePenance: (penanceId, status) =>
    sendJSON(`/api/v1/penances/${penanceId}`, "PATCH", { status }),
};

export default penanceService;
