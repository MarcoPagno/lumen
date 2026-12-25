import localDate from "infra/date.js";

// Works and dates from the Enchiridion Indulgentiarum (4th edition). The
// `source` is the number of the concession.
const CONDITIONS = [
  {
    title: "Confissão sacramental",
    text: "Pode ser alguns dias antes ou depois, cerca de vinte. Uma confissão serve para várias indulgências.",
  },
  {
    title: "Comunhão eucarística",
    text: "Uma para cada indulgência, de preferência no mesmo dia.",
  },
  {
    title: "Oração pelas intenções do Papa",
    text: "Um Pai-Nosso e uma Ave-Maria bastam, para cada indulgência.",
  },
  {
    title: "Desapego de todo pecado",
    text: "Também do venial. Se faltar isso ou outra condição, a indulgência é parcial.",
  },
];

const ANY_DAY = [
  {
    title: "Adoração eucarística",
    work: "Ficar ao menos meia hora diante do Santíssimo Sacramento.",
    source: "conc. 7",
  },
  {
    title: "Leitura da Sagrada Escritura",
    work: "Ler a Bíblia por ao menos meia hora, como leitura espiritual.",
    source: "conc. 30",
  },
  {
    title: "Terço em comum ou na igreja",
    work: "Rezar cinco dezenas sem interrupção, meditando os mistérios, numa igreja ou oratório, em família ou em grupo. Rezado sozinho em casa, a indulgência é parcial.",
    source: "conc. 17",
  },
  {
    title: "Via-Sacra",
    work: "Percorrer as estações erigidas numa igreja, meditando a Paixão e passando de uma à outra.",
    source: "conc. 13",
  },
];

// Granted for a limited time by a decree, outside the Enchiridion.
const TEMPORARY = [
  {
    key: "ano-sao-francisco",
    from: "2026-01-10",
    to: "2027-01-10",
    title: "Ano de São Francisco",
    work: "Visitar em peregrinação uma igreja conventual franciscana ou um lugar dedicado a São Francisco e ficar um tempo em oração, terminando com o Pai-Nosso, o Creio e invocações a Nossa Senhora, São Francisco e Santa Clara.",
    source: "Penitenciaria Apostólica, 10/01/2026",
  },
];

function getForDate(date, year) {
  const monthDay = date.slice(5);
  const found = [];
  const add = (key, title, work, source, extra) =>
    found.push({ key, title, work, source, ...extra });

  if (monthDay === "01-01") {
    add(
      "veni-creator",
      "Início do ano",
      "Participar, numa igreja ou oratório, do canto ou recitação solene do Veni Creator (Vinde, Espírito Criador).",
      "conc. 26",
    );
  }
  if (monthDay === "02-22" || monthDay === "11-09") {
    add(
      "catedral",
      "Visita à catedral",
      "Visitar a catedral e rezar ali o Pai-Nosso e o Creio.",
      "conc. 33",
    );
  }
  if (
    localDate.getWeekday(date) === 5 &&
    date > year.ashWednesday &&
    date < year.goodFriday
  ) {
    add(
      "crucifixo",
      "Sexta-feira da Quaresma",
      "Depois da comunhão, rezar diante de um crucifixo a oração “Eis-me aqui, ó bom e dulcíssimo Jesus”.",
      "conc. 8",
      { prayer: "crucifixo" },
    );
  }
  if (date === year.holyThursday) {
    add(
      "tantum-ergo",
      "Quinta-feira Santa",
      "Recitar o Tantum ergo (Tão sublime Sacramento) na reposição solene, depois da Missa da Ceia do Senhor.",
      "conc. 7",
    );
  }
  if (date === year.goodFriday) {
    add(
      "adoracao-cruz",
      "Sexta-feira Santa",
      "Participar da adoração da Cruz na celebração da Paixão do Senhor.",
      "conc. 13",
    );
  }
  if (date === localDate.addDays(year.easter, -1)) {
    add(
      "vigilia-pascal",
      "Vigília Pascal",
      "Renovar as promessas do batismo na Vigília.",
      "conc. 28",
    );
  }
  if (date === year.divineMercy) {
    add(
      "misericordia",
      "Domingo da Divina Misericórdia",
      "Participar, numa igreja, das devoções à Divina Misericórdia; ou, diante do Santíssimo, rezar o Pai-Nosso, o Creio e “Jesus misericordioso, eu confio em vós”.",
      "decreto de 29/06/2002",
    );
  }
  if (date === year.pentecost) {
    add(
      "veni-creator",
      "Pentecostes",
      "Participar, numa igreja ou oratório, do canto ou recitação solene do Veni Creator (Vinde, Espírito Criador).",
      "conc. 26",
    );
  }
  if (date === year.corpusChristi) {
    add(
      "procissao",
      "Corpus Christi",
      "Participar com devoção da procissão eucarística.",
      "conc. 7",
    );
  }
  if (date === year.sacredHeart) {
    add(
      "reparacao",
      "Sagrado Coração de Jesus",
      "Participar da recitação pública do ato de reparação (Dulcíssimo Jesus).",
      "conc. 3",
    );
  }
  if (date === year.peterAndPaul) {
    add(
      "pedro-e-paulo",
      "São Pedro e São Paulo",
      "Usar com devoção um crucifixo, terço, escapulário ou medalha abençoado pelo Papa ou por um bispo, rezando o Creio; ou visitar a catedral ou uma basílica menor e rezar ali o Pai-Nosso e o Creio.",
      "conc. 14 e 33",
    );
  }
  if (monthDay === "08-02") {
    add(
      "porciuncula",
      "Perdão de Assis (Porciúncula)",
      "Visitar a igreja paroquial e rezar ali o Pai-Nosso e o Creio. Vale desde o meio-dia da véspera.",
      "conc. 33",
    );
  }
  if (monthDay >= "11-01" && monthDay <= "11-08") {
    add(
      "cemiterio",
      "Pelos falecidos: visita ao cemitério",
      "Visitar um cemitério e rezar pelos falecidos, ainda que só mentalmente. Uma vez por dia, de 1 a 8 de novembro.",
      "conc. 29",
      { for_the_dead: true },
    );
  }
  if (date === year.allSouls) {
    add(
      "finados",
      "Finados: visita à igreja",
      "Visitar uma igreja ou oratório e rezar ali o Pai-Nosso e o Creio. Vale desde o meio-dia da véspera.",
      "conc. 29",
      { for_the_dead: true },
    );
  }
  if (date === year.christTheKing) {
    add(
      "cristo-rei",
      "Cristo Rei",
      "Participar da recitação pública do ato de consagração do gênero humano a Cristo Rei.",
      "conc. 2",
    );
  }
  if (monthDay === "12-31") {
    add(
      "te-deum",
      "Fim do ano",
      "Participar, numa igreja ou oratório, do canto ou recitação do Te Deum em ação de graças.",
      "conc. 26",
    );
  }

  return found;
}

function getTemporary(date) {
  return TEMPORARY.filter((item) => item.from <= date && date <= item.to);
}

const indulgences = { CONDITIONS, ANY_DAY, getForDate, getTemporary };

export default indulgences;
