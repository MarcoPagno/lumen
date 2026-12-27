import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import disputationModel from "models/disputation.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .get(controller.canRequest("read:topic:self"), getHandler)
  .post(controller.canRequest("create:topic"), postHandler)
  .handler(controller.errorHandlers);

async function getHandler(request, response) {
  const output = await disputationModel.findAllByUser(request.context.user.id);
  response.status(200).json(output);
}

async function postHandler(request, response) {
  const output = await disputationModel.create(
    request.context.user.id,
    request.body,
  );
  response.status(201).json(output);
}
