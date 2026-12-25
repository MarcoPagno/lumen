import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import routineModel from "models/routine.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .patch(controller.canRequest("update:routine:self"), patchHandler)
  .handler(controller.errorHandlers);

async function patchHandler(request, response) {
  const settings = await routineModel.updateSettings(
    request.context.user.id,
    request.body,
  );

  response.status(200).json(settings);
}
