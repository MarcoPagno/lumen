import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import routineModel from "models/routine.js";
import authorizationModel from "models/authorization.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .get(controller.canRequest("read:routine:self"), getHandler)
  .post(controller.canRequest("update:routine:self"), postHandler)
  .handler(controller.errorHandlers);

async function getHandler(request, response) {
  const userTryingToGet = request.context.user;
  const items = await routineModel.findAllItems(userTryingToGet.id);

  const secureOutputValues = authorizationModel.filterOutput(
    userTryingToGet,
    "update:routine:self",
    items,
  );

  response.status(200).json(secureOutputValues);
}

async function postHandler(request, response) {
  const userTryingToPost = request.context.user;
  const item = await routineModel.createItem(userTryingToPost.id, request.body);

  const secureOutputValues = authorizationModel.filterOutput(
    userTryingToPost,
    "update:routine:self",
    item,
  );

  response.status(201).json(secureOutputValues);
}
