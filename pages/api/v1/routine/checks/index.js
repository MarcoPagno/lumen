import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import routineModel from "models/routine.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .post(controller.canRequest("update:routine:self"), postHandler)
  .handler(controller.errorHandlers);

async function postHandler(request, response) {
  const { date, is_done } = await routineModel.setCheck(
    request.context.user.id,
    request.body,
  );

  response.status(200).json({ date, is_done });
}
