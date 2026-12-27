import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import quoteModel from "models/quote.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .delete(controller.canRequest("create:reading_log"), deleteHandler)
  .handler(controller.errorHandlers);

async function deleteHandler(request, response) {
  await quoteModel.remove(request.context.user.id, request.query.quote_id);
  response.status(204).end();
}
