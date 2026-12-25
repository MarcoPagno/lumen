import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import { NotFoundError } from "infra/errors.js";
import readingContent from "models/reading-content.js";
import seasonModel from "models/season.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .get(controller.canRequest("read:reading"), getHandler)
  .handler(controller.errorHandlers);

async function getHandler(request, response) {
  const text = seasonModel.findText(request.query.slug);
  if (!text) {
    throw new NotFoundError({
      message: "Season text not found",
      action: "Choose one of the texts of the season",
    });
  }

  const content = await readingContent.fetchLiveContent({
    source: "vatican",
    external_id: text.url,
    url: text.url,
    sections: text.sections,
  });

  if (content) {
    response.setHeader("Cache-Control", "private, max-age=86400");
  }
  response.status(200).json({
    title: text.title,
    author: text.author,
    reading_title: text.reading_title,
    url: text.url,
    content,
  });
}
