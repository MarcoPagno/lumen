import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import routineModel from "models/routine.js";
import authorizationModel from "models/authorization.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .patch(controller.canRequest("update:routine:self"), patchHandler)
  .delete(controller.canRequest("update:routine:self"), deleteHandler)
  .handler(controller.errorHandlers);

async function patchHandler(request, response) {
  const userTryingToPatch = request.context.user;
  const item = await routineModel.updateItem(
    request.query.item_id,
    userTryingToPatch.id,
    request.body,
  );

  const secureOutputValues = authorizationModel.filterOutput(
    userTryingToPatch,
    "update:routine:self",
    item,
  );

  response.status(200).json(secureOutputValues);
}

async function deleteHandler(request, response) {
  const userTryingToDelete = request.context.user;
  const item = await routineModel.archiveItem(
    request.query.item_id,
    userTryingToDelete.id,
  );

  const secureOutputValues = authorizationModel.filterOutput(
    userTryingToDelete,
    "update:routine:self",
    item,
  );

  response.status(200).json(secureOutputValues);
}
