import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import readingGoalModel from "models/reading-goal.js";
import authorizationModel from "models/authorization.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .get(controller.canRequest("read:reading_goal:self"), getHandler)
  .post(controller.canRequest("create:reading_goal"), postHandler)
  .handler(controller.errorHandlers);

async function getHandler(request, response) {
  const userTryingToGet = request.context.user;
  const goals = await readingGoalModel.findActiveByUser(userTryingToGet.id);
  const streak = await readingGoalModel.getStreak(userTryingToGet.id);

  const secureOutputValues = authorizationModel.filterOutput(
    userTryingToGet,
    "read:reading_goal:self",
    { goals, streak },
  );

  response.status(200).json(secureOutputValues);
}

async function postHandler(request, response) {
  const userTryingToPost = request.context.user;
  const newGoal = await readingGoalModel.create(
    userTryingToPost.id,
    request.body,
  );

  const secureOutputValues = authorizationModel.filterOutput(
    userTryingToPost,
    "create:reading_goal",
    newGoal,
  );

  response.status(201).json(secureOutputValues);
}
