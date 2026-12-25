import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import localDate from "infra/date.js";
import { NotFoundError, ValidationError } from "infra/errors.js";
import hablarcondios from "infra/sources/hablarcondios.js";

export default createRouter().get(getHandler).handler(controller.errorHandlers);

async function getHandler(request, response) {
  const { date } = request.query;

  if (date !== localDate.getTodayDateOnly()) {
    throw new ValidationError({
      message: "Only today's meditation is available",
      action: "Ask for the meditation of the current day (YYYY-MM-DD)",
    });
  }

  const meditation = await hablarcondios.fetchForDate(date);
  if (!meditation) {
    throw new NotFoundError({
      message: "Meditation not found",
      action: "Open the original site",
    });
  }

  // The date is part of the address, so a confirmed text never goes stale.
  const maxAge = meditation.is_confirmed ? 86400 : 300;
  response.setHeader("Cache-Control", `public, s-maxage=${maxAge}`);
  response.status(200).json({ date, ...meditation });
}
