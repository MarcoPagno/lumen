// The texts are in the public domain or freely licensed, so they live here.
// Each one is loaded only when somebody reads it.
const LOADERS = {
  criton: () => import("models/philosophy-texts/criton.json"),
  "reflexoes-sobre-a-vaidade": () =>
    import("models/philosophy-texts/reflexoes-sobre-a-vaidade.json"),
  "apologia-de-socrates": () =>
    import("models/philosophy-texts/apologia-de-socrates.json"),
  "manual-de-epicteto": () =>
    import("models/philosophy-texts/manual-de-epicteto.json"),
  meditacoes: () => import("models/philosophy-texts/meditacoes.json"),
  "consolacao-da-filosofia": () =>
    import("models/philosophy-texts/consolacao-da-filosofia.json"),
  "discurso-do-metodo": () =>
    import("models/philosophy-texts/discurso-do-metodo.json"),
  ortodoxia: () => import("models/philosophy-texts/ortodoxia.json"),
  "etica-a-nicomaco": () =>
    import("models/philosophy-texts/etica-a-nicomaco.json"),
};

async function fetchChapters(slug) {
  const { default: text } = await LOADERS[slug]();
  return text.chapters;
}

const philosophyText = { fetchChapters };

export default philosophyText;
