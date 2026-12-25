import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import routineModel from "models/routine.js";
import authorizationModel from "models/authorization.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .get(controller.canRequest("read:routine:self"), getHandler)
  .handler(controller.errorHandlers);

async function getHandler(request, response) {
  const userTryingToGet = request.context.user;
  const day = await routineModel.getDay(userTryingToGet.id, request.query.date);

  const secureOutputValues = authorizationModel.filterOutput(
    userTryingToGet,
    "read:routine:self",
    day,
  );

  response.status(200).json(secureOutputValues);
}
