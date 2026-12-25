import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import penanceModel from "models/penance.js";
import authorizationModel from "models/authorization.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .patch(controller.canRequest("update:penance:self"), patchHandler)
  .handler(controller.errorHandlers);

async function patchHandler(request, response) {
  const userTryingToPatch = request.context.user;
  const penanceId = request.query.penance_id;

  const updatedPenance = await penanceModel.update(
    penanceId,
    userTryingToPatch.id,
    request.body || {},
  );

  const secureOutputValues = authorizationModel.filterOutput(
    userTryingToPatch,
    "update:penance:self",
    updatedPenance,
  );

  response.status(200).json(secureOutputValues);
}
