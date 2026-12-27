// The API speaks English; the interface doesn't. Unknown messages fall back to
// a generic text instead of reaching the screen untranslated.
const TRANSLATIONS = [
  [/^Only (\d+) pages are left/, "Faltam só $1 páginas neste livro."],
  [/^This goal had no quota yesterday/, "Esta meta não tinha páginas ontem."],
  [/^This reading goal is no longer active/, "Esta meta já foi encerrada."],
  [/^Pages read must be/, "Informe um número de páginas, a partir de zero."],
  [
    /^Total pages must be an integer between 1 and (\d+)/,
    "O livro precisa ter entre 1 e $1 páginas.",
  ],
  [
    /^Pages per day must be an integer between 1 and (\d+)/,
    "Escolha entre 1 e $1 páginas por dia.",
  ],
  [/^Deadline cannot be in the past/, "O prazo não pode ser no passado."],
  [/^(Deadline|Due date) must be/, "Informe uma data válida."],
  [/^(Progress can only|Only today)/, "Só dá para marcar hoje ou ontem."],
  [
    /^This item is checked automatically/,
    "Este item marca sozinho quando você faz a atividade.",
  ],
  [/^Invalid weekdays/, "Escolha ao menos um dia da semana."],
  [/^Last confession must be/, "A data da confissão não pode ser no futuro."],
  [
    /^Confession interval must be/,
    "O lembrete pode ser de 1 a 365 dias depois.",
  ],
  [/^Title must have between/, "O título precisa ter de 2 a 200 letras."],
  [
    /^Title must have at least (\d+)/,
    "O título precisa ter ao menos $1 letras.",
  ],
  [/^Pending penance not found/, "Esta penitência já foi resolvida."],
  [/^Explanation is required/, "Escreva sua explicação."],
  [/^No review is due/, "Não há revisão para fazer neste tema agora."],
  [/^Diary entry cannot be empty/, "Escreva algo antes de salvar."],
  [/^This season is over/, "Este tempo já terminou."],
  [/^This passage can't be read yet/, "Leia os trechos na ordem."],
  [
    /^This passage can't be changed/,
    "Só dá para desfazer o último trecho lido hoje.",
  ],
  [
    /^Question must have between/,
    "Escreva a pergunta em uma frase, de 5 a 200 letras.",
  ],
  [/^Text must have between/, "Escreva algo, com até 20 mil letras."],
  [/^Quote must have between/, "A citação precisa ter de 3 a 2000 letras."],
  [
    /^The disputation is incomplete/,
    "Para concluir, escreva sua resposta e responda a cada objeção.",
  ],
  [/^A disputation takes up to (\d+)/, "São até $1 objeções."],
  [/^Answer the question before/, "Responda à pergunta primeiro."],
  [/^No reading available/, "Não há leitura disponível."],
  [/^This page was already added/, "Esta página já foi adicionada."],
  [/^Could not access the page/, "Não foi possível abrir essa página."],
  [/^Invalid authentication credentials/, "Email ou senha incorretos."],
  [/^Email already in use/, "Este email já está em uso."],
  [/^(Email format is wrong|Invalid email)/, "Informe um email válido."],
  [/^Username already in use/, "Este nome de usuário já está em uso."],
  [
    /^Username must be between/,
    "O nome de usuário precisa ter de 3 a 30 letras.",
  ],
  [
    /^Username can only contain/,
    "O nome de usuário só pode ter letras e números.",
  ],
  [
    /^(Password must be|Invalid password)/,
    "A senha precisa ter de 6 a 72 caracteres.",
  ],
  [
    /^Activation token/,
    "Este link de ativação expirou ou já foi usado. Entre com sua conta ou cadastre-se de novo.",
  ],
  [/^Sem conexão/, "Sem conexão. Tente de novo."],
  [/^Invalid or expired session/, "Sua sessão expirou. Entre de novo."],
  [/^Insufficient permissions/, "Sua conta não tem permissão para fazer isso."],
  [/not found$/, "Isso não existe mais. Atualize a página."],
];

const FALLBACK = "Não foi possível concluir. Tente de novo.";

export function translateApiMessage(message = "") {
  const found = TRANSLATIONS.find(([pattern]) => pattern.test(message));
  if (!found) return FALLBACK;

  const [pattern, translation] = found;
  return translation.replace("$1", message.match(pattern)[1]);
}

export async function parseApiError(response) {
  const body = await response.json().catch(() => ({}));
  return { message: translateApiMessage(body.message) };
}
