import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import spiritualBookModel from "models/spiritual-book.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .get(controller.canRequest("read:book:self"), getHandler)
  .patch(controller.canRequest("update:book:self"), patchHandler)
  .handler(controller.errorHandlers);

async function getHandler(request, response) {
  const { slug, number } = request.query;
  const passage = await spiritualBookModel.getPassage(
    request.context.user.id,
    slug,
    number === undefined ? undefined : Number(number),
  );
  response.status(200).json(passage);
}

async function patchHandler(request, response) {
  const book = await spiritualBookModel.setRead(
    request.context.user.id,
    request.query.slug,
    request.body,
  );
  response.status(200).json(book);
}
