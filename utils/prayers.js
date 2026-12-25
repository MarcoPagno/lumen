export const ROSARY_MYSTERIES = {
  gozosos: {
    name: "Mistérios gozosos",
    list: [
      "A anunciação do Anjo a Maria",
      "A visita de Maria a Isabel",
      "O nascimento de Jesus em Belém",
      "A apresentação do Menino Jesus no templo",
      "A perda e o encontro de Jesus no templo",
    ],
  },
  dolorosos: {
    name: "Mistérios dolorosos",
    list: [
      "A agonia de Jesus no horto",
      "A flagelação de Jesus",
      "A coroação de espinhos",
      "Jesus carrega a cruz até o Calvário",
      "A crucifixão e morte de Jesus",
    ],
  },
  gloriosos: {
    name: "Mistérios gloriosos",
    list: [
      "A ressurreição de Jesus",
      "A ascensão de Jesus ao céu",
      "A vinda do Espírito Santo",
      "A assunção de Maria ao céu",
      "A coroação de Maria como Rainha do céu e da terra",
    ],
  },
  luminosos: {
    name: "Mistérios luminosos",
    list: [
      "O batismo de Jesus no Jordão",
      "A autorrevelação de Jesus nas bodas de Caná",
      "O anúncio do Reino de Deus e o convite à conversão",
      "A transfiguração de Jesus",
      "A instituição da Eucaristia",
    ],
  },
};

const MYSTERIES_BY_WEEKDAY = [
  "gloriosos",
  "gozosos",
  "dolorosos",
  "gloriosos",
  "luminosos",
  "dolorosos",
  "gozosos",
];

export function getMysteries(weekday) {
  return ROSARY_MYSTERIES[MYSTERIES_BY_WEEKDAY[weekday]];
}

export const EXAMEN_STEPS = [
  {
    title: "Agradecer",
    text: "Pôr-se na presença de Deus e agradecer o que recebeu hoje, com nome e hora.",
  },
  {
    title: "Pedir luz",
    text: "Pedir ao Espírito Santo que mostre o dia como Deus o vê.",
  },
  {
    title: "Rever o dia",
    text: "Percorrer a manhã, a tarde e a noite. Onde correspondi? Onde me afastei?",
  },
  {
    title: "Pedir perdão",
    text: "Um ato de contrição simples e confiante, sem remoer.",
  },
  {
    title: "Um propósito",
    text: "Escolher uma só coisa, concreta, para amanhã.",
  },
];

// `v` is said by the leader and `r` answered by the others; plain strings are
// said by everyone.
export const PRAYERS = [
  {
    slug: "oferecimento",
    title: "Oferecimento do dia",
    lines: [
      "Ofereço-vos, ó meu Deus, em união com o Santíssimo Coração de Jesus, por meio do Coração Imaculado de Maria, as orações, obras, sofrimentos e alegrias deste dia, em reparação de nossas ofensas e por todas as intenções pelas quais o mesmo Divino Coração está continuamente intercedendo e sacrificando-se em nossos altares.",
      "Eu vo-las ofereço de modo particular pelas intenções do Santo Padre. Amém.",
    ],
  },
  {
    slug: "angelus",
    title: "Angelus",
    note: "Rezado ao longo do ano às 6h, 12h e 18h, fora do Tempo Pascal.",
    lines: [
      {
        v: "O Anjo do Senhor anunciou a Maria.",
        r: "E ela concebeu do Espírito Santo.",
      },
      "Ave, Maria…",
      {
        v: "Eis aqui a serva do Senhor.",
        r: "Faça-se em mim segundo a vossa palavra.",
      },
      "Ave, Maria…",
      { v: "E o Verbo se fez carne.", r: "E habitou entre nós." },
      "Ave, Maria…",
      {
        v: "Rogai por nós, Santa Mãe de Deus.",
        r: "Para que sejamos dignos das promessas de Cristo.",
      },
      "Oremos: Infundi, Senhor, em nossos corações a vossa graça, para que, conhecendo pela anunciação do Anjo a encarnação de Jesus Cristo, vosso Filho, cheguemos, por sua paixão e cruz, à glória da ressurreição. Pelo mesmo Cristo, nosso Senhor. Amém.",
    ],
  },
  {
    slug: "regina-caeli",
    title: "Regina Caeli (Rainha do Céu)",
    note: "Substitui o Angelus no Tempo Pascal, do Domingo de Páscoa a Pentecostes.",
    lines: [
      {
        v: "Rainha do céu, alegrai-vos, aleluia.",
        r: "Porque quem merecestes trazer em vosso puríssimo seio, aleluia.",
      },
      {
        v: "Ressuscitou como disse, aleluia.",
        r: "Rogai por nós a Deus, aleluia.",
      },
      {
        v: "Exultai e alegrai-vos, ó Virgem Maria, aleluia.",
        r: "Porque o Senhor ressuscitou verdadeiramente, aleluia.",
      },
      "Oremos: Ó Deus, que vos dignastes alegrar o mundo com a ressurreição do vosso Filho Jesus Cristo, nosso Senhor, concedei-nos, vos suplicamos, que por sua Mãe, a Virgem Maria, alcancemos as alegrias da vida eterna. Pelo mesmo Cristo, nosso Senhor. Amém.",
    ],
  },
  {
    slug: "pai-nosso",
    title: "Pai-Nosso",
    lines: [
      "Pai nosso, que estais nos céus, santificado seja o vosso nome; venha a nós o vosso reino; seja feita a vossa vontade, assim na terra como no céu.",
      "O pão nosso de cada dia nos dai hoje; perdoai-nos as nossas ofensas, assim como nós perdoamos a quem nos tem ofendido; e não nos deixeis cair em tentação, mas livrai-nos do mal. Amém.",
    ],
  },
  {
    slug: "creio",
    title: "Creio (Símbolo dos Apóstolos)",
    lines: [
      "Creio em Deus Pai todo-poderoso, criador do céu e da terra. E em Jesus Cristo, seu único Filho, nosso Senhor, que foi concebido pelo poder do Espírito Santo, nasceu da Virgem Maria, padeceu sob Pôncio Pilatos, foi crucificado, morto e sepultado, desceu à mansão dos mortos, ressuscitou ao terceiro dia, subiu aos céus, está sentado à direita de Deus Pai todo-poderoso, donde há de vir a julgar os vivos e os mortos.",
      "Creio no Espírito Santo, na santa Igreja Católica, na comunhão dos santos, na remissão dos pecados, na ressurreição da carne, na vida eterna. Amém.",
    ],
  },
  {
    slug: "salve-rainha",
    title: "Salve-Rainha",
    lines: [
      "Salve, Rainha, Mãe de misericórdia, vida, doçura e esperança nossa, salve!",
      "A vós bradamos, os degredados filhos de Eva. A vós suspiramos, gemendo e chorando neste vale de lágrimas.",
      "Eia, pois, advogada nossa, esses vossos olhos misericordiosos a nós volvei. E, depois deste desterro, mostrai-nos Jesus, bendito fruto do vosso ventre.",
      "Ó clemente, ó piedosa, ó doce sempre Virgem Maria.",
      {
        v: "Rogai por nós, Santa Mãe de Deus.",
        r: "Para que sejamos dignos das promessas de Cristo. Amém.",
      },
    ],
  },
  {
    slug: "contricao",
    title: "Ato de contrição",
    lines: [
      "Meu Deus, eu me arrependo de todo o coração de vos ter ofendido, porque sois tão bom e amável. Prometo, com a vossa graça, esforçar-me para ser bom. Meu Jesus, misericórdia!",
    ],
  },
  {
    slug: "crucifixo",
    title: "Oração diante do crucifixo",
    lines: [
      "Eis-me aqui, ó bom e dulcíssimo Jesus! De joelhos me prostro em vossa presença e vos suplico, com todo o fervor de minha alma, que vos digneis gravar em meu coração os mais vivos sentimentos de fé, esperança e caridade, verdadeiro arrependimento de meus pecados e firme propósito de emenda, enquanto vou considerando, com vivo afeto e dor, as vossas cinco chagas, tendo diante dos olhos aquilo que o profeta Davi já dizia de vós, ó bom Jesus: “Traspassaram minhas mãos e meus pés, contaram todos os meus ossos”.",
    ],
  },
  {
    slug: "espirito-santo",
    title: "Vinde, Espírito Santo",
    lines: [
      "Vinde, Espírito Santo, enchei os corações dos vossos fiéis e acendei neles o fogo do vosso amor.",
      {
        v: "Enviai o vosso Espírito e tudo será criado.",
        r: "E renovareis a face da terra.",
      },
      "Oremos: Ó Deus, que instruístes os corações dos vossos fiéis com a luz do Espírito Santo, fazei que apreciemos retamente todas as coisas segundo o mesmo Espírito e gozemos sempre da sua consolação. Por Cristo, Senhor nosso. Amém.",
    ],
  },
];
