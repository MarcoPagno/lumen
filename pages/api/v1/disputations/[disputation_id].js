import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import disputationModel from "models/disputation.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .get(controller.canRequest("read:topic:self"), getHandler)
  .patch(controller.canRequest("create:topic"), patchHandler)
  .delete(controller.canRequest("create:topic"), deleteHandler)
  .handler(controller.errorHandlers);

async function getHandler(request, response) {
  const output = await disputationModel.findOne(
    request.context.user.id,
    request.query.disputation_id,
  );
  response.status(200).json(output);
}

async function patchHandler(request, response) {
  const output = await disputationModel.update(
    request.context.user.id,
    request.query.disputation_id,
    request.body,
  );
  response.status(200).json(output);
}

async function deleteHandler(request, response) {
  await disputationModel.remove(
    request.context.user.id,
    request.query.disputation_id,
  );
  response.status(204).end();
}
