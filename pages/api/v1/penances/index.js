import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import penanceModel from "models/penance.js";
import authorizationModel from "models/authorization.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .get(controller.canRequest("read:penance:self"), getHandler)
  .handler(controller.errorHandlers);

async function getHandler(request, response) {
  const userTryingToGet = request.context.user;

  penanceModel.validateStatus(request.query.status);

  await penanceModel.evaluateMissedGoalsForUser(userTryingToGet.id);

  const penances = await penanceModel.listByUser(userTryingToGet.id, {
    status: request.query.status,
  });

  const secureOutputValues = authorizationModel.filterOutput(
    userTryingToGet,
    "read:penance:self",
    penances,
  );

  response.status(200).json(secureOutputValues);
}
