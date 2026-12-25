import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import { ValidationError } from "infra/errors.js";
import spiritualBookModel from "models/spiritual-book.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .patch(controller.canRequest("update:book:self"), patchHandler)
  .handler(controller.errorHandlers);

const ACTIONS = {
  active: spiritualBookModel.start,
  paused: spiritualBookModel.pause,
};

async function patchHandler(request, response) {
  const action = Object.hasOwn(ACTIONS, request.body?.status)
    ? ACTIONS[request.body.status]
    : null;
  if (!action) {
    throw new ValidationError({
      message: "Invalid spiritual reading status",
      action: "Use `active` or `paused`",
    });
  }

  const book = await action(request.context.user.id, request.query.slug);
  response.status(200).json(book);
}
