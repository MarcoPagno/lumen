import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import questionModel from "models/question.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .get(controller.canRequest("read:topic:self"), getHandler)
  .delete(controller.canRequest("create:topic"), deleteHandler)
  .handler(controller.errorHandlers);

async function getHandler(request, response) {
  const output = await questionModel.findOne(
    request.context.user.id,
    request.query.question_id,
  );
  response.status(200).json(output);
}

async function deleteHandler(request, response) {
  await questionModel.archive(
    request.context.user.id,
    request.query.question_id,
  );
  response.status(204).end();
}
