import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import readingGoalModel from "models/reading-goal.js";
import authorizationModel from "models/authorization.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .post(controller.canRequest("update:reading_goal:self"), postHandler)
  .handler(controller.errorHandlers);

async function postHandler(request, response) {
  const userTryingToPost = request.context.user;
  const goalId = request.query.goal_id;

  const result = await readingGoalModel.logProgress(
    goalId,
    userTryingToPost.id,
    request.body.pages_read,
    request.body.log_date,
  );

  const secureOutputValues = authorizationModel.filterOutput(
    userTryingToPost,
    "update:reading_goal:self",
    result,
  );

  response.status(200).json(secureOutputValues);
}
