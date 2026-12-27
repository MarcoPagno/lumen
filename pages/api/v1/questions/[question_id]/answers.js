import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import questionModel from "models/question.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .post(controller.canRequest("create:topic"), postHandler)
  .patch(controller.canRequest("create:topic"), patchHandler)
  .handler(controller.errorHandlers);

async function postHandler(request, response) {
  const output = await questionModel.answer(
    request.context.user.id,
    request.query.question_id,
    request.body,
  );
  response.status(200).json(output);
}

async function patchHandler(request, response) {
  const output = await questionModel.reflect(
    request.context.user.id,
    request.query.question_id,
    request.body,
  );
  response.status(200).json(output);
}
