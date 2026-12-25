import localDate from "infra/date.js";
import celebrations from "models/liturgical-celebrations.json";
import indulgences from "models/indulgences.js";

const { addDays, diffInDays, getWeekday } = localDate;

const FRIDAY = 5;

const SEASON_NAMES = {
  advent: "Advento",
  christmas: "Tempo do Natal",
  ordinary: "Tempo Comum",
  lent: "Quaresma",
  triduum: "Tríduo Pascal",
  easter: "Tempo Pascal",
};

const SEASON_COLORS = {
  advent: "violet",
  christmas: "white",
  ordinary: "green",
  lent: "violet",
  easter: "white",
};

const RANK_LABELS = {
  solemnity: "Solenidade",
  feast: "Festa",
  memorial: "Memória",
};

const WEEKDAY_NAMES = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];

// Order in the table of liturgical days (Universal Norms, n. 59), reduced to
// what is needed to decide which celebration prevails on a given day.
const PRECEDENCE = {
  triduum: 1,
  privileged: 2,
  solemnity: 3,
  lordFeast: 5,
  sunday: 6,
  feast: 7,
  privilegedWeekday: 9,
  memorial: 10,
  weekday: 12,
  optional: 13,
};

// Feasts of the Lord replace a Sunday in Ordinary Time; other feasts don't.
const LORD_FEASTS = ["02-02", "08-06", "09-14", "11-09"];

const celebrationsByDate = Map.groupBy
  ? Map.groupBy(celebrations, (item) => item.date)
  : celebrations.reduce(
      (map, item) => map.set(item.date, [...(map.get(item.date) ?? []), item]),
      new Map(),
    );

const yearCache = new Map();

// Gregorian computus (Meeus/Jones/Butcher).
function getEaster(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function getSundayOnOrAfter(date) {
  return addDays(date, (7 - getWeekday(date)) % 7);
}

function getYear(year) {
  if (!yearCache.has(year)) yearCache.set(year, buildYear(year));
  return yearCache.get(year);
}

// Movable dates as celebrated in Brazil, where the CNBB moved Epiphany,
// Ascension, Peter and Paul, Assumption and All Saints to a Sunday.
function buildYear(year) {
  const easter = getEaster(year);
  const epiphany = getSundayOnOrAfter(`${year}-01-02`);
  const advent = getSundayOnOrAfter(`${year}-11-27`);
  const palmSunday = addDays(easter, -7);
  const christmasSunday = getSundayOnOrAfter(`${year}-12-26`);

  const dates = {
    easter,
    epiphany,
    advent,
    palmSunday,
    // On January 7 or 8 Epiphany pushes the Baptism of the Lord to Monday.
    baptism: addDays(epiphany, epiphany >= `${year}-01-07` ? 1 : 7),
    ashWednesday: addDays(easter, -46),
    holyThursday: addDays(easter, -3),
    goodFriday: addDays(easter, -2),
    divineMercy: addDays(easter, 7),
    ascension: addDays(easter, 42),
    pentecost: addDays(easter, 49),
    motherOfChurch: addDays(easter, 50),
    trinity: addDays(easter, 56),
    corpusChristi: addDays(easter, 60),
    sacredHeart: addDays(easter, 68),
    immaculateHeart: addDays(easter, 69),
    christTheKing: addDays(advent, -7),
    holyFamily:
      christmasSunday <= `${year}-12-31` ? christmasSunday : `${year}-12-30`,
    peterAndPaul: getSundayOnOrAfter(`${year}-06-28`),
    assumption: getSundayOnOrAfter(`${year}-08-15`),
    // All Souls keeps November 2 even on a Sunday, so All Saints stays put.
    allSaints:
      getWeekday(`${year}-11-02`) === 0
        ? `${year}-11-01`
        : getSundayOnOrAfter(`${year}-11-01`),
    allSouls: `${year}-11-02`,
  };

  dates.joseph = getJosephDate(year, dates);
  dates.annunciation = getAnnunciationDate(year, dates);
  dates.johnTheBaptist = [dates.sacredHeart, dates.corpusChristi].includes(
    `${year}-06-24`,
  )
    ? `${year}-06-23`
    : `${year}-06-24`;

  const movable = new Map();
  const add = (date, name, rank, color, precedence) =>
    movable.set(date, [
      ...(movable.get(date) ?? []),
      { name, rank, color, precedence: PRECEDENCE[precedence ?? rank] },
    ]);

  add(`${year}-12-25`, "Natal do Senhor", "solemnity", "white", "privileged");
  add(epiphany, "Epifania do Senhor", "solemnity", "white", "privileged");
  add(dates.baptism, "Batismo do Senhor", "feast", "white", "lordFeast");
  add(dates.joseph, "São José, esposo de Nossa Senhora", "solemnity", "white");
  add(dates.annunciation, "Anunciação do Senhor", "solemnity", "white");
  add(easter, "Domingo de Páscoa", "solemnity", "white", "triduum");
  for (let day = 1; day <= 6; day++) {
    add(
      addDays(easter, day),
      `${WEEKDAY_NAMES[day]} na Oitava da Páscoa`,
      "solemnity",
      "white",
      "privileged",
    );
  }
  add(
    dates.ascension,
    "Ascensão do Senhor",
    "solemnity",
    "white",
    "privileged",
  );
  add(dates.pentecost, "Pentecostes", "solemnity", "red", "privileged");
  add(
    dates.motherOfChurch,
    "Bem-aventurada Virgem Maria, Mãe da Igreja",
    "memorial",
    "white",
  );
  add(dates.trinity, "Santíssima Trindade", "solemnity", "white");
  add(dates.corpusChristi, "Corpus Christi", "solemnity", "white");
  add(dates.sacredHeart, "Sagrado Coração de Jesus", "solemnity", "white");
  add(dates.immaculateHeart, "Imaculado Coração de Maria", "memorial", "white");
  add(
    dates.johnTheBaptist,
    "Nascimento de São João Batista",
    "solemnity",
    "white",
  );
  add(dates.peterAndPaul, "São Pedro e São Paulo", "solemnity", "red");
  add(dates.assumption, "Assunção de Nossa Senhora", "solemnity", "white");
  add(dates.allSaints, "Todos os Santos", "solemnity", "white");
  add(
    dates.allSouls,
    "Comemoração de Todos os Fiéis Defuntos",
    "commemoration",
    "violet",
    "solemnity",
  );
  add(
    dates.christTheKing,
    "Nosso Senhor Jesus Cristo, Rei do Universo",
    "solemnity",
    "white",
  );
  add(
    dates.holyFamily,
    "Sagrada Família de Jesus, Maria e José",
    "feast",
    "white",
    "lordFeast",
  );

  return { ...dates, movable };
}

function getJosephDate(year, { palmSunday, ashWednesday, easter }) {
  const date = `${year}-03-19`;
  if (date >= palmSunday && date < easter) return addDays(palmSunday, -1);
  const isLentSunday = date > ashWednesday && getWeekday(date) === 0;
  return isLentSunday ? addDays(date, 1) : date;
}

function getAnnunciationDate(year, { palmSunday, easter }) {
  const date = `${year}-03-25`;
  if (date >= palmSunday && date <= addDays(easter, 7)) {
    return addDays(easter, 8);
  }
  return getWeekday(date) === 0 ? addDays(date, 1) : date;
}

function getSeason(date) {
  const year = getYear(Number(date.slice(0, 4)));

  if (date <= year.baptism) return "christmas";
  if (date < year.ashWednesday) return "ordinary";
  if (date < year.holyThursday) return "lent";
  if (date < year.easter) return "triduum";
  if (date <= year.pentecost) return "easter";
  if (date < year.advent) return "ordinary";
  if (date.slice(5) < "12-25") return "advent";
  return "christmas";
}

// The day as given by the season alone, before any saint is considered.
function getSeasonDay(date, season) {
  const year = getYear(Number(date.slice(0, 4)));
  const weekday = getWeekday(date);
  const weekdayName = WEEKDAY_NAMES[weekday];
  const isSunday = weekday === 0;
  const sunday = addDays(date, -weekday);
  const color = SEASON_COLORS[season];
  const day = (name, precedence, dayColor = color) => ({
    name,
    rank: isSunday ? "sunday" : "weekday",
    color: dayColor,
    precedence: PRECEDENCE[precedence],
  });

  if (season === "triduum") {
    if (date === year.holyThursday) {
      return day("Quinta-feira Santa", "triduum", "white");
    }
    return date === year.goodFriday
      ? day("Sexta-feira Santa, Paixão do Senhor", "triduum", "red")
      : day("Sábado Santo", "triduum", "white");
  }

  if (season === "lent") {
    if (date === year.ashWednesday) {
      return day("Quarta-feira de Cinzas", "privileged");
    }
    if (date === year.palmSunday) {
      return day("Domingo de Ramos", "privileged", "red");
    }
    if (date > year.palmSunday) {
      return day(`${weekdayName} da Semana Santa`, "privileged");
    }
    const week = diffInDays(addDays(year.easter, -42), sunday) / 7 + 1;
    if (week < 1) {
      return day(`${weekdayName} depois das Cinzas`, "privilegedWeekday");
    }
    return isSunday
      ? day(
          `${week}º Domingo da Quaresma`,
          "privileged",
          week === 4 ? "rose" : color,
        )
      : day(
          `${weekdayName} da ${week}ª semana da Quaresma`,
          "privilegedWeekday",
        );
  }

  if (season === "easter") {
    const week = diffInDays(year.easter, sunday) / 7 + 1;
    if (date === year.divineMercy) {
      return day("2º Domingo da Páscoa, da Divina Misericórdia", "privileged");
    }
    return isSunday
      ? day(`${week}º Domingo da Páscoa`, "privileged")
      : day(`${weekdayName} da ${week}ª semana da Páscoa`, "weekday");
  }

  if (season === "advent") {
    const week = diffInDays(year.advent, sunday) / 7 + 1;
    if (isSunday) {
      return day(
        `${week}º Domingo do Advento`,
        "privileged",
        week === 3 ? "rose" : color,
      );
    }
    return day(
      `${weekdayName} da ${week}ª semana do Advento`,
      date.slice(5) >= "12-17" ? "privilegedWeekday" : "weekday",
    );
  }

  if (season === "christmas") {
    if (date.slice(5) > "12-25") {
      return day(
        `${Number(date.slice(8)) - 24}º dia na Oitava do Natal`,
        isSunday ? "sunday" : "privilegedWeekday",
      );
    }
    return day(
      isSunday
        ? "Domingo do Tempo do Natal"
        : `${weekdayName} do Tempo do Natal`,
      isSunday ? "sunday" : "weekday",
    );
  }

  const week = getOrdinaryWeek(date, sunday, year);
  return isSunday
    ? day(`${week}º Domingo do Tempo Comum`, "sunday")
    : day(`${weekdayName} da ${week}ª semana do Tempo Comum`, "weekday");
}

// After Pentecost the weeks are counted back from Christ the King, which is
// always the 34th Sunday.
function getOrdinaryWeek(date, sunday, year) {
  if (date > year.pentecost) {
    return 34 - diffInDays(sunday, year.christTheKing) / 7;
  }
  const firstSunday = addDays(year.baptism, -getWeekday(year.baptism));
  return diffInDays(firstSunday, sunday) / 7 + 1;
}

function getCelebration(date) {
  const season = getSeason(date);
  const seasonDay = getSeasonDay(date, season);
  const year = getYear(Number(date.slice(0, 4)));
  const monthDay = date.slice(5);

  const fixed = (celebrationsByDate.get(monthDay) ?? []).map((item) => ({
    ...item,
    precedence: LORD_FEASTS.includes(monthDay)
      ? PRECEDENCE.lordFeast
      : PRECEDENCE[item.rank],
  }));

  // The Holy See allows Brazil to keep the Immaculate Conception on its own
  // day even when it falls on a Sunday of Advent.
  if (monthDay === "12-08") fixed[0].precedence = PRECEDENCE.privileged - 0.5;

  // Array.prototype.sort is stable: on a tie the movable celebration, listed
  // first, prevails over the fixed one.
  const all = [...(year.movable.get(date) ?? []), seasonDay, ...fixed].sort(
    (a, b) => a.precedence - b.precedence,
  );

  const [main, ...others] = all;
  const allowsMemorials = main.precedence >= PRECEDENCE.privilegedWeekday;

  return {
    season,
    main,
    seasonDay,
    optional:
      allowsMemorials && main.rank === "weekday"
        ? others
            .filter((item) => ["memorial", "optional"].includes(item.rank))
            .map((item) => item.name)
        : [],
  };
}

function getPrecept(date) {
  const year = getYear(Number(date.slice(0, 4)));
  const names = {
    [`${date.slice(0, 4)}-01-01`]: "Santa Maria, Mãe de Deus",
    [year.corpusChristi]: "Corpus Christi",
    [`${date.slice(0, 4)}-12-08`]: "Imaculada Conceição",
    [`${date.slice(0, 4)}-12-25`]: "Natal do Senhor",
  };
  return names[date] ?? null;
}

function getObligations(date, celebration) {
  const year = getYear(Number(date.slice(0, 4)));
  const obligations = [];
  const precept = getPrecept(date);

  if (precept || getWeekday(date) === 0) {
    obligations.push({
      key: "mass",
      title: precept ? "Dia de preceito: Santa Missa" : "Santa Missa dominical",
      detail:
        "Participar da missa e evitar o trabalho que impeça o culto, a alegria e o descanso do dia. A missa na véspera, à tarde, também vale.",
    });
  }

  if (date === year.ashWednesday || date === year.goodFriday) {
    obligations.push(
      {
        key: "fast",
        title: "Jejum",
        detail:
          "Uma refeição completa e, se preciso, algo leve de manhã e à noite. Obriga a partir dos 18 anos, até completar 59.",
      },
      {
        key: "abstinence",
        title: "Abstinência de carne",
        detail: "Obriga a partir dos 14 anos. Peixe, ovos e laticínios podem.",
      },
    );
  } else if (
    getWeekday(date) === FRIDAY &&
    celebration.main.rank !== "solemnity"
  ) {
    obligations.push({
      key: "friday_penance",
      title: "Penitência da sexta-feira",
      detail:
        "Abster-se de carne. No Brasil pode ser trocada por outra penitência, principalmente uma obra de caridade ou um exercício de piedade.",
    });
  }

  return obligations;
}

function getNotes(date, celebration) {
  const notes = [];
  const tomorrow = addDays(date, 1);
  const tomorrowPrecept = getPrecept(tomorrow);
  const { ashWednesday, goodFriday } = getYear(Number(tomorrow.slice(0, 4)));

  if (tomorrowPrecept) {
    notes.push(
      `Amanhã é dia de preceito (${tomorrowPrecept}). A missa de hoje à tarde ou à noite já cumpre a obrigação.`,
    );
  }
  if (tomorrow === ashWednesday || tomorrow === goodFriday) {
    notes.push("Amanhã é dia de jejum e abstinência de carne.");
  }
  if (getWeekday(date) === FRIDAY && celebration.main.rank === "solemnity") {
    notes.push(
      "Hoje é sexta-feira, mas a solenidade dispensa a penitência: pode comer carne.",
    );
  }
  if (date.slice(5) === "11-01" && getWeekday(date) === 6) {
    notes.push(
      "Todos os Santos no sábado: há orientações diferentes sobre a obrigação da missa. Confirme com sua diocese.",
    );
  }
  return notes;
}

function getCycles(date) {
  const year = Number(date.slice(0, 4));
  const liturgicalYear = date >= getYear(year).advent ? year + 1 : year;
  return {
    sunday: ["C", "A", "B"][liturgicalYear % 3],
    weekday: liturgicalYear % 2 === 1 ? "ímpar" : "par",
  };
}

function getDay(date) {
  const celebration = getCelebration(date);
  const { season, main, seasonDay, optional } = celebration;

  return {
    date,
    season,
    season_name: SEASON_NAMES[season],
    title: main.name,
    season_title: main === seasonDay ? null : seasonDay.name,
    rank: main.rank,
    rank_label: RANK_LABELS[main.rank] ?? null,
    color: main.color,
    optional,
    cycles: getCycles(date),
    is_precept: getPrecept(date) !== null,
    obligations: getObligations(date, celebration),
    notes: getNotes(date, celebration),
    indulgences: indulgences.getForDate(
      date,
      getYear(Number(date.slice(0, 4))),
    ),
    marian_antiphon: season === "easter" ? "regina-caeli" : "angelus",
  };
}

function getDays(from, count) {
  return Array.from({ length: count }, (_, index) =>
    getDay(addDays(from, index)),
  );
}

const liturgicalCalendar = { getEaster, getYear, getDay, getDays };

export default liturgicalCalendar;
