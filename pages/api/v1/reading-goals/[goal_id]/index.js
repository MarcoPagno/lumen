import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import readingGoalModel from "models/reading-goal.js";
import authorizationModel from "models/authorization.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .patch(controller.canRequest("update:reading_goal:self"), patchHandler)
  .handler(controller.errorHandlers);

async function patchHandler(request, response) {
  const userTryingToPatch = request.context.user;
  const goal = await readingGoalModel.update(
    request.query.goal_id,
    userTryingToPatch.id,
    request.body,
  );

  const secureOutputValues = authorizationModel.filterOutput(
    userTryingToPatch,
    "read:reading_goal:self",
    goal,
  );

  response.status(200).json(secureOutputValues);
}
