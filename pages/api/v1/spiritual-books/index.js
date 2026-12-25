import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import spiritualBookModel from "models/spiritual-book.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .get(controller.canRequest("read:book:self"), getHandler)
  .handler(controller.errorHandlers);

async function getHandler(request, response) {
  const books = await spiritualBookModel.findAllByUser(request.context.user.id);
  response.status(200).json(books);
}
