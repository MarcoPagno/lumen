import vatican from "infra/sources/vatican.js";
import permanencia from "infra/sources/permanencia.js";
import webpage from "infra/sources/webpage.js";
import escritas from "infra/sources/escritas.js";
import hablarcondios from "infra/sources/hablarcondios.js";
import wikiquote from "infra/sources/wikiquote.js";
import blogger from "infra/sources/blogger.js";
import wikisource from "infra/sources/wikisource.js";
import readingText from "models/reading-text.js";

const LONG_PARAGRAPH =
  "A fé cristã ensina que Deus criou o mundo com sabedoria e por amor, e que o homem foi chamado a conhecê-lo e servi-lo com todo o coração. ";

function paragraphs(firstNumber, count) {
  return Array.from(
    { length: count },
    (_, index) =>
      `<p align="left"><b>${firstNumber + index}.</b> ${LONG_PARAGRAPH.repeat(3)}</p>`,
  ).join("");
}

describe("vatican.extractDocumentHtml", () => {
  test("keeps the document text and removes language bar and notes", () => {
    const page = `
      <div class="documento"><div class="testo">
        <div class="translation-field"><span class="translation"><a>DE</a> - <a>PT</a></span></div>
        <p>[EN - ES - PT]</p>
        <p>${LONG_PARAGRAPH.repeat(10)}</p>
        <p>${LONG_PARAGRAPH.repeat(10)}</p>
        <hr>
        <p>Notas</p><p>[1] Mt 16,26.</p>
      </div></div>`;

    const html = vatican.extractDocumentHtml(page);
    const text = readingText.toPlainText(html);

    expect(text).toContain("A fé cristã ensina");
    expect(text).not.toContain("EN - ES");
    expect(text).not.toContain("DE");
    expect(text).not.toContain("Mt 16,26");
  });
});

describe("vatican.extractCatechismUnits", () => {
  const page = `
    <div id="corpo"><table><tr><td>
      <p align="center"><b>ARTIGO 1</b></p>
      <p align="center"><b>«CREIO EM DEUS PAI»</b></p>
      <p align="center">PARÁGRAFO 1</p>
      <p align="center"><b>CREIO EM DEUS</b></p>
      <p align="left"><b>199.</b> Introdução curta.</p>
      <p align="left"><b>I. «Creio em um só Deus»</b></p>
      ${paragraphs(200, 3)}
      <p align="left"><b>II. Deus revela o seu nome</b></p>
      ${paragraphs(203, 4)}
      <p align="left"><b>Resumindo:</b></p>
      <p align="left"><b>228.</b> Resumo curto.</p>
    </td></tr></table></div>`;

  test("splits the page into units by section headings", () => {
    const units = vatican.extractCatechismUnits(page);

    expect(units.map((unit) => unit.title)).toEqual([
      "I. «Creio em um só Deus» (§§ 199–202)",
      "II. Deus revela o seu nome (§§ 203–228)",
    ]);
  });

  test("keeps the article and paragraph as context", () => {
    const [unit] = vatican.extractCatechismUnits(page);
    expect(unit.collection).toBe(
      "Catecismo da Igreja Católica · Parágrafo 1 — Creio em deus",
    );
  });

  test("merges the summary into the previous unit", () => {
    const units = vatican.extractCatechismUnits(page);
    expect(readingText.toPlainText(units[1].html)).toContain("Resumo curto.");
  });
});

describe("vatican.getKind", () => {
  test("detects the document kind from the url", () => {
    expect(
      vatican.getKind(
        "https://www.vatican.va/content/leo-xiii/pt/encyclicals/documents/hf_l-xiii_enc_15051891_rerum-novarum.html",
      ),
    ).toBe("encíclica");
    expect(
      vatican.getKind(
        "https://www.vatican.va/archive/hist_councils/ii_vatican_council/documents/vat-ii_const_19641121_lumen-gentium_po.html",
      ),
    ).toBe("constituição conciliar");
  });
});

describe("permanencia.extractArticle", () => {
  test("extracts title and body", () => {
    const article = permanencia.extractArticle(`
      <nav><a>Menu</a></nav>
      <div class="col-lg-8 mb-3"><h2>"Novo Pentecostes"</h2><p>É a última novidade.</p></div>`);

    expect(article.title).toBe('"Novo Pentecostes"');
    expect(readingText.toPlainText(article.html)).toBe("É a última novidade.");
  });
});

describe("webpage.extractMain", () => {
  test("picks the element with most paragraph text and cleans the title", () => {
    const page = webpage.extractMain(`
      <html><head>
        <meta property="og:title" content="Sobre a oração - Blog Católico">
        <meta property="og:site_name" content="Blog Católico">
        <meta name="author" content="Fulano">
      </head><body>
        <nav><p>Início</p><p>Contato</p></nav>
        <div class="sidebar"><p>Assine</p></div>
        <article><h1>Sobre a oração</h1><p>${LONG_PARAGRAPH}</p><p>${LONG_PARAGRAPH}</p></article>
      </body></html>`);

    expect(page.title).toBe("Sobre a oração");
    expect(page.author).toBe("Fulano");
    expect(readingText.toPlainText(page.html)).toContain("A fé cristã ensina");
    expect(page.html).not.toContain("Assine");
    expect(page.html).not.toContain("<h1>");
  });
});

describe("webpage.validateUrl", () => {
  test("accepts public http(s) addresses", () => {
    expect(webpage.validateUrl("https://permanencia.org.br/texto")).toBe(
      "https://permanencia.org.br/texto",
    );
  });

  test("rejects private and invalid addresses", () => {
    for (const url of [
      "ftp://exemplo.com",
      "http://localhost/",
      "http://172.16.0.1/",
      "http://169.254.169.254/latest",
      "http://intranet/",
      "texto",
    ]) {
      expect(() => webpage.validateUrl(url)).toThrow("Invalid URL");
    }
  });
});

describe("permanencia.extractArticle byline", () => {
  test("detects the author line below the title", () => {
    const article = permanencia.extractArticle(`
      <div class="col-lg-12 mb-3"><h2>O terceiro segredo</h2>
      <p class="rteright"><em>Dom Lourenço Fleichman, OSB</em></p>
      <p>Texto do artigo.</p></div>`);

    expect(article.author).toBe("Dom Lourenço Fleichman, OSB");
    expect(readingText.toPlainText(article.html)).toBe("Texto do artigo.");
  });

  test("does not take quotes or dedications as author", () => {
    for (const line of [
      "“Ide vós também para a minha vinha”",
      "A Carlos Drummond de Andrade",
      "Uma frase em itálico que termina com ponto.",
    ]) {
      const article = permanencia.extractArticle(
        `<div class="col-lg-12"><h2>Título</h2><p><em>${line}</em></p><p>Texto.</p></div>`,
      );
      expect(article.author).toBeNull();
    }
  });
});

describe("escritas.extractPoem", () => {
  const page = `
    <header>
      <h1 class="poem-display-title">Sagração dos Ossos</h1>
      <a href="/pt/bruno-tolentino">Bruno Tolentino</a>
    </header>
    <div class="poem-body">Considerai estes ossos<br />— tíbios, inúteis —<br /><br />que sob a lápide dormem</div>`;

  test("extracts title and verses", () => {
    const poem = escritas.extractPoem(page, "bruno-tolentino");
    expect(poem.title).toBe("Sagração dos Ossos");
    expect(poem.isFromAuthor).toBe(true);
    expect(readingText.sanitizeHtml(poem.html)).toBe(
      "<p>Considerai estes ossos<br>— tíbios, inúteis —<br><br>que sob a lápide dormem</p>",
    );
  });

  test("detects poems from other authors", () => {
    const poem = escritas.extractPoem(page, "manuel-bandeira");
    expect(poem.isFromAuthor).toBe(false);
  });
});

describe("vatican.extractSections", () => {
  test("keeps the numbered paragraphs asked for, with their headings", () => {
    const html = vatican.extractSections(
      `<p>Introdução</p><p>1. Um.</p><p>Continua o um.</p>
       <p>A vida eterna</p><p>2. Dois.</p><p>« Citação breve ».</p>
       <p>Maria</p><p>3. Três.</p><p>BENEDICTUS PP. XVI</p>`,
      [[2, 2]],
    );
    expect(html).toBe(
      "<p>A vida eterna</p><p>2. Dois.</p><p>« Citação breve ».</p>",
    );
  });
});

describe("hablarcondios.extractMeditation", () => {
  test("extracts the title and a sanitized body", () => {
    const meditation = hablarcondios.extractMeditation(`
      <article>
        <header><h1>Meditação diária</h1></header>
        <figure><img src="x.jpg" onerror="alert(1)"></figure>
        <p onclick="alert(1)">Senhor, ensina-nos a <i>rezar</i>.</p>
        <script>alert("xss")</script>
        <iframe src="https://evil.example"></iframe>
        <p><a href="javascript:alert(1)">Leia mais</a></p>
      </article>`);

    expect(meditation.title).toBe("Meditação diária");
    expect(meditation.day).toBeNull();
    expect(meditation.html).toBe(
      "<p>Senhor, ensina-nos a <em>rezar</em>.</p><p>Leia mais</p>",
    );
  });

  test("separates the day and the title from the text", () => {
    const meditation = hablarcondios.extractMeditation(`
      <article>
        <h1>Meditação diária</h1>
        <p class="DiaLiturgico">TEMPO DO ADVENTO. 24 DE DEZEMBRO</p>
        <p class="Titulo">29. ESPERANDO JESUS</p>
        <p>Texto.</p>
      </article>`);
    expect(meditation).toEqual({
      day: "TEMPO DO ADVENTO. 24 DE DEZEMBRO",
      title: "ESPERANDO JESUS",
      html: "<p>Texto.</p>",
    });
  });

  test("recognises the day by the date or by the weekday", () => {
    const { isForDate } = hablarcondios;
    expect(isForDate("NATAL. 25 DE DEZEMBRO", "2026-12-25")).toBe(true);
    expect(isForDate("NATAL. 25 DE DEZEMBRO", "2026-12-26")).toBe(false);
    expect(isForDate("ESTÊVÃO.26 DEDEZEMBRO", "2026-12-26")).toBe(true);
    const lent = "QUARESMA. SEGUNDA SEMANA. SEXTA-FEIRA";
    expect(isForDate(lent, "2027-02-26")).toBe(true);
    expect(isForDate(lent, "2027-02-25")).toBe(false);
    expect(isForDate("SAGRADO CORAÇÃO", "2027-06-04")).toBeNull();
  });

  describe("fetchForDate", () => {
    const page = (day) =>
      `<article><p class="DiaLiturgico">${day}</p><p>Texto.</p></article>`;

    function mockSite({ previous, current, next }) {
      return jest.spyOn(global, "fetch").mockImplementation(async (url) => {
        if (url.includes("dia-anterior")) return new Response(page(previous));
        if (url.includes("dia-seguinte")) return new Response(page(next));
        return new Response(page(current));
      });
    }

    afterEach(() => {
      jest.restoreAllMocks();
      jest.useRealTimers();
    });

    test("in the evening in Brazil, when the site has moved to tomorrow", async () => {
      jest.useFakeTimers({ now: new Date("2026-12-25T23:30:00Z") });
      const site = mockSite({
        previous: "25 DE DEZEMBRO",
        current: "26 DE DEZEMBRO",
        next: "27 DE DEZEMBRO",
      });
      const meditation = await hablarcondios.fetchForDate("2026-12-25");
      expect(meditation).toMatchObject({
        day: "25 DE DEZEMBRO",
        is_confirmed: true,
      });
      expect(site).toHaveBeenCalledTimes(1);
    });

    test("looks at the other pages when the site is a day behind", async () => {
      jest.useFakeTimers({ now: new Date("2026-12-25T12:00:00Z") });
      mockSite({
        previous: "23 DE DEZEMBRO",
        current: "24 DE DEZEMBRO",
        next: "25 DE DEZEMBRO",
      });
      expect(await hablarcondios.fetchForDate("2026-12-25")).toMatchObject({
        day: "25 DE DEZEMBRO",
        is_confirmed: true,
      });
    });

    test("admits when it can't find the day", async () => {
      jest.useFakeTimers({ now: new Date("2026-12-25T12:00:00Z") });
      mockSite({
        previous: "20 DE DEZEMBRO",
        current: "21 DE DEZEMBRO",
        next: "22 DE DEZEMBRO",
      });
      expect(
        (await hablarcondios.fetchForDate("2026-12-25")).is_confirmed,
      ).toBe(false);
    });
  });

  test("returns null when the page has no article", () => {
    expect(hablarcondios.extractMeditation("<div>Erro</div>")).toBeNull();
  });
});

describe("permanencia.isPlausibleAuthorName", () => {
  test("accepts real author bylines", () => {
    for (const name of [
      "Dom Lourenço Fleichman, OSB",
      "Pe. François-Marie Chautard",
      "D. José Pereira Alves",
      "Irmãs da FSSPX",
      "Gustavo Corção",
      "Jean Madiran",
    ]) {
      expect(permanencia.isPlausibleAuthorName(name)).toBe(true);
    }
  });

  test("rejects titles, liturgical days and notes", () => {
    for (const name of [
      "4O domingo do advento",
      "Domingo de Páscoa",
      "LEIA A CONTINUAÇÃO",
      "relendo textos antigos sobre a família",
      "si si no no",
      "Si Si No No",
      "Revista Permanência",
      "Sexta-feira Santa",
    ]) {
      expect(permanencia.isPlausibleAuthorName(name)).toBe(false);
    }
  });
});

describe("wikiquote.extractQuotes", () => {
  const page = `
    <div class="mw-parser-output">
      <div class="mw-heading mw-heading2"><h2>Atribuídas</h2></div>
      <div class="mw-heading mw-heading3"><h3>Verificadas</h3></div>
      <ul><li>A esperança é o sonho do homem acordado, e a ela devemos muito.</li></ul>
      <div class="mw-heading mw-heading3"><h3>Metafísica</h3></div>
      <ul><li>Todos os homens, por natureza, desejam o conhecimento das coisas.
        <ul><li>Livro I, 980a</li></ul></li></ul>
      <ul><li>Curta.</li></ul>
      <div class="mw-heading mw-heading2"><h2>Sobre Aristóteles</h2></div>
      <ul><li>Aristóteles foi o mestre de todos os que sabem, disse o poeta.</li></ul>
    </div>`;

  test("extracts quotes with sources and skips quotes about the author", () => {
    expect(wikiquote.extractQuotes(page)).toEqual([
      {
        text: "A esperança é o sonho do homem acordado, e a ela devemos muito.",
        source: null,
      },
      {
        text: "Todos os homens, por natureza, desejam o conhecimento das coisas.",
        source: "Livro I, 980a",
      },
    ]);
  });

  test("groups quotes escaping html", () => {
    const [html] = wikiquote.groupQuotes([
      { text: "Se a < b então <script>", source: "Fonte" },
    ]);
    expect(html).toBe(
      "<blockquote><p>Se a &lt; b então &lt;script&gt;</p><p><em>— Fonte</em></p></blockquote>",
    );
  });
});

describe("blogger.toPost", () => {
  test("normalizes a blogger feed entry", () => {
    const post = blogger.toPost(
      {
        id: { $t: "tag:blogger.com,1999:blog-123.post-456" },
        title: { $t: " Aquinas on the soul " },
        published: { $t: "2024-05-01T10:00:00.000-07:00" },
        content: { $t: "<p>Text</p>" },
        link: [
          {
            rel: "alternate",
            href: "https://edwardfeser.blogspot.com/2024/05/aquinas.html",
          },
        ],
      },
      "https://edwardfeser.blogspot.com/",
    );

    expect(post).toEqual({
      external_id: "edwardfeser.blogspot.com:456",
      title: "Aquinas on the soul",
      url: "https://edwardfeser.blogspot.com/2024/05/aquinas.html",
      year: 2024,
      html: "<p>Text</p>",
      is_from_site: true,
    });
  });
});

describe("language prefixes in external ids", () => {
  test("wikisource keeps portuguese ids without prefix", () => {
    expect(wikisource.parseExternalId("Dom Casmurro/I")).toEqual({
      lang: "pt",
      title: "Dom Casmurro/I",
    });
    expect(
      wikisource.parseExternalId("en:Leaves of Grass (1882)/Song of Myself"),
    ).toEqual({ lang: "en", title: "Leaves of Grass (1882)/Song of Myself" });
  });

  test("wikiquote supports portuguese and english pages", () => {
    expect(wikiquote.parseExternalId("wikiquote:Aristóteles")).toEqual({
      lang: "pt",
      page: "Aristóteles",
    });
    expect(wikiquote.parseExternalId("wikiquote:en:Fulton J. Sheen")).toEqual({
      lang: "en",
      page: "Fulton J. Sheen",
    });
  });
});
