import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import quoteModel from "models/quote.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .get(controller.canRequest("read:reading_log:self"), getHandler)
  .handler(controller.errorHandlers);

async function getHandler(request, response) {
  const output = await quoteModel.findForToday(request.context.user.id);
  response.status(200).json(output);
}
