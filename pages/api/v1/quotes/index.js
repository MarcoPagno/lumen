import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import quoteModel from "models/quote.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .get(controller.canRequest("read:reading_log:self"), getHandler)
  .post(controller.canRequest("create:reading_log"), postHandler)
  .handler(controller.errorHandlers);

async function getHandler(request, response) {
  const output = await quoteModel.findAllByUser(request.context.user.id);
  response.status(200).json(output);
}

async function postHandler(request, response) {
  const output = await quoteModel.create(request.context.user.id, request.body);
  response.status(201).json(output);
}
