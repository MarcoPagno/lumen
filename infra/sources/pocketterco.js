import { parse } from "node-html-parser";
import http from "infra/sources/http.js";

const ORIGIN = "https://pocketterco.com.br/livro";

const client = http.createClient();

function getBookUrl(slug) {
  return `${ORIGIN}/${slug}`;
}

// The page of the site's reader carries the whole book as JSON.
function extractChapters(pageHtml) {
  const config = parse(pageHtml, {
    blockTextElements: { script: true },
  }).querySelector("#book-reader-config");
  if (!config) return [];

  return JSON.parse(config.rawText).book.chapters.map((chapter) => ({
    part_title: chapter.partTitle?.trim() || null,
    title: chapter.title.trim(),
    paragraphs: chapter.blocks
      .map((block) => block.text.replace(/\s+/g, " ").trim())
      .filter(Boolean),
  }));
}

async function fetchChapters(slug) {
  const pageHtml = await client.getHtml(`${getBookUrl(slug)}?leitor=1`, {
    timeoutInMilliseconds: 15000,
    interactive: true,
  });
  return extractChapters(pageHtml);
}

const pocketterco = {
  getBookUrl,
  extractChapters,
  fetchChapters,
};

export default pocketterco;
