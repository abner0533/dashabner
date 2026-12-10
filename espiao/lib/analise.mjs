// Analisa copy, roteiro e direcionamento de um anúncio usando o Claude Code em modo headless
// (`claude -p`). Roda com o login do Claude Code de quem executa, ou seja, dentro do plano
// (Pro/Max/Team), sem API paga. O Claude lê os frames do vídeo com a ferramenta Read.
import { spawn } from "node:child_process";
import path from "node:path";
import { z } from "zod";
import { tempo } from "./transcricao.mjs";

const Cena = z.object({
  inicio: z.string().describe("mm:ss"),
  fim: z.string().describe("mm:ss"),
  funcao: z.string().describe("Papel da cena: gancho, problema, agitação, solução, demonstração, prova social, oferta, CTA..."),
  visual: z.string().describe("O que aparece na tela: enquadramento, pessoa, ação, cenário, produto"),
  fala: z.string().describe("Fala/narração literal desse trecho (vazio se não houver)"),
  textoNaTela: z.string().describe("Legendas/letterings visíveis (vazio se não houver)"),
});

export const Analise = z.object({
  resumo: z.string().describe("2-3 frases: o que o anúncio vende e como"),
  categorias: z
    .array(z.enum(["servico-sendo-feito", "delivery", "ugc", "depoimento", "oferta", "institucional", "outro"]))
    .describe("Em quais tipos de referência este anúncio se encaixa (pode ser mais de um)"),
  relevanciaParaBluma: z.number().describe("0 a 10: quanto essa referência serve para a Bluma, mesmo sendo de outro nicho"),
  formato: z.string().describe("Ex.: UGC selfie, depoimento, demonstração, antes/depois, motion/estático, entrevista de rua"),
  duracao: z.string(),
  gancho: z.object({
    texto: z.string().describe("Os primeiros ~3 segundos: fala e/ou texto na tela"),
    tipo: z.string().describe("Ex.: pergunta, dor, curiosidade, contraintuitivo, prova, oferta direta"),
    porQueFunciona: z.string(),
  }),
  estruturaNarrativa: z.string().describe("Ex.: PAS (problema-agitação-solução), AIDA, depoimento, lista, demonstração"),
  roteiro: z.array(Cena).describe("Roteiro cena a cena, em ordem"),
  copy: z.object({
    angulo: z.string().describe("Ângulo principal de venda"),
    dorOuDesejo: z.string(),
    promessa: z.string(),
    oferta: z.string().describe("Desconto, frete, bônus, garantia... ou 'sem oferta explícita'"),
    cta: z.string(),
    gatilhos: z.array(z.string()).describe("Gatilhos mentais usados, cada um com o trecho que o comprova"),
    tomDeVoz: z.string(),
    objecoesQuebradas: z.array(z.string()),
    palavrasChave: z.array(z.string()),
  }),
  publicoProvavel: z.string(),
  pontosFortes: z.array(z.string()),
  pontosFracos: z.array(z.string()),
  nota: z.number().describe("0 a 10: força do criativo como referência"),
  justificativaNota: z.string(),
  direcionamento: z.object({
    oQueCopiar: z.array(z.string()).describe("Mecânicas/estruturas que valem replicar (não copiar literalmente)"),
    oQueEvitar: z.array(z.string()),
    adaptacaoBluma: z.string().describe("Como a Bluma pode usar essa referência, específico para os serviços dela"),
    roteiroSugerido: z.array(Cena).describe("Roteiro original para a Bluma inspirado na estrutura deste anúncio"),
    ganchosAlternativos: z.array(z.string()).describe("5 ganchos para a Bluma testar"),
    headlinesSugeridas: z.array(z.string()).describe("3 a 5 headlines/textos principais para a Bluma"),
    briefingCaptacao: z.string().describe("Orientação prática para gravar: elenco, locação, enquadramentos, duração, ritmo"),
  }),
});

const SISTEMA = `Você é estrategista sênior de criativos de performance (Meta Ads) no Brasil.
Sua tarefa é dissecar anúncios de concorrentes e de marcas de nichos vizinhos para virar referência
para a marca do cliente. A referência não precisa ser do mesmo negócio: o que importa é estrutura,
gancho, ritmo, formato e linguagem que possam ser adaptados (ex.: um spa vira "spa em casa", um
delivery de comida vira "a profissional chegando na sua porta").

Regras:
- Escreva em português do Brasil.
- Seja literal ao transcrever falas e textos na tela; seja analítico no restante.
- O roteiro deve cobrir o vídeo inteiro, cena a cena, usando os timestamps dos frames e da transcrição.
- Se um dado não estiver disponível (ex.: anúncio sem áudio, só imagem), diga isso no campo em vez de inventar.
- No direcionamento, nunca proponha copiar texto ou imagem do concorrente: proponha estruturas e ideias
  originais adaptadas à marca do cliente, e evite promessas que a marca não possa cumprir.`;

/**
 * @param {{anuncio: ReturnType<import('./biblioteca.mjs').normalizar>,
 *          transcricao: {texto: string, trechos: {inicio:number,fim:number,texto:string}[]} | null,
 *          frames: {segundo:number, arquivo:string}[], imagem?: string|null,
 *          duracao: number|null, contextoMarca: string, pasta: string, modelo?: string}} entrada
 */
export async function analisarAnuncio(entrada) {
  const { anuncio, transcricao, frames, imagem, duracao, contextoMarca, pasta, modelo } = entrada;

  const imagens = [
    ...frames.map((f) => `- ${path.relative(pasta, f.arquivo)} (frame em ${tempo(f.segundo)})`),
    ...(imagem ? [`- ${path.relative(pasta, imagem)} (criativo estático)`] : []),
  ];
  const pedido = [
    imagens.length
      ? `Antes de analisar, abra com a ferramenta Read cada imagem abaixo (estão na pasta atual):\n${imagens.join("\n")}`
      : "Este anúncio não tem imagens disponíveis; analise só o texto.",
    "",
    montarPedido(anuncio, transcricao, duracao, contextoMarca),
  ].join("\n");

  const args = [
    "-p",
    "--output-format", "json",
    "--json-schema", JSON.stringify(schemaJson()),
    "--allowedTools", "Read",
    "--append-system-prompt", SISTEMA,
  ];
  if (modelo) args.push("--model", modelo);

  const saida = await rodarClaude(args, pedido, pasta);
  if (saida.is_error || !saida.structured_output) {
    throw new Error(`Claude Code não devolveu a análise (${saida.subtype || "erro"}): ${String(saida.result || "").slice(0, 300)}`);
  }
  return Analise.parse(saida.structured_output);
}

let schemaCache = null;
export function schemaJson() {
  if (!schemaCache) {
    const { $schema, ...resto } = z.toJSONSchema(Analise);
    void $schema;
    schemaCache = resto;
  }
  return schemaCache;
}

/** Executa `claude -p` com o pedido no stdin e devolve o JSON de saída. */
function rodarClaude(args, pedido, cwd) {
  const binario = process.env.ESPIAO_CLAUDE || "claude";
  // Garante que a análise use o login do plano, e não uma chave de API que esteja no ambiente.
  const env = { ...process.env };
  delete env.ANTHROPIC_API_KEY;
  delete env.ANTHROPIC_AUTH_TOKEN;

  const tentar = (usarShell) =>
    new Promise((resolve, reject) => {
      const filho = spawn(binario, usarShell ? args.map(aspasCmd) : args, {
        cwd, env, shell: usarShell, windowsHide: true,
      });
      let out = "";
      let err = "";
      const limite = setTimeout(() => filho.kill(), 15 * 60_000);
      filho.stdout.on("data", (d) => (out += d));
      filho.stderr.on("data", (d) => (err += d));
      filho.on("error", reject);
      filho.on("close", (codigo) => {
        clearTimeout(limite);
        try {
          resolve(JSON.parse(out));
        } catch {
          reject(new Error(`claude -p saiu com código ${codigo}: ${(err || out).trim().slice(0, 400)}`));
        }
      });
      filho.stdin.end(pedido);
    });

  return tentar(false).catch((erro) => {
    // No Windows, instalações via npm expõem `claude.cmd`, que só roda através do shell.
    if (process.platform === "win32" && ["ENOENT", "EINVAL"].includes(erro.code)) return tentar(true);
    if (erro.code === "ENOENT") {
      throw new Error("Comando `claude` não encontrado. Instale o Claude Code e faça login com sua conta do plano.");
    }
    throw erro;
  });
}

function aspasCmd(arg) {
  return `"${String(arg).replace(/"/g, '\\"')}"`;
}

function montarPedido(anuncio, transcricao, duracao, contextoMarca) {
  const linhas = [
    "<marca_cliente>",
    contextoMarca.trim(),
    "</marca_cliente>",
    "",
    "<anuncio_concorrente>",
    `Anunciante: ${anuncio.pageName}`,
    `No ar desde: ${anuncio.inicio ?? "?"} (${anuncio.diasNoAr ?? "?"} dias; anúncios que ficam muito tempo no ar costumam estar performando)`,
    `Plataformas: ${anuncio.plataformas.join(", ") || "?"}`,
    `Duração do vídeo: ${duracao ? `${duracao.toFixed(1)}s` : "não é vídeo / desconhecida"}`,
    "",
    "Texto principal:",
    ...(anuncio.textos.length ? anuncio.textos.map((t, i) => `[${i + 1}] ${t}`) : ["(não disponível)"]),
    "",
    `Títulos: ${anuncio.titulos.join(" | ") || "(não disponível)"}`,
    `Descrições: ${anuncio.descricoes.join(" | ") || "(não disponível)"}`,
    `Legenda do link: ${anuncio.legendas.join(" | ") || "(não disponível)"}`,
    ...(anuncio.textoPagina
      ? ["", "Texto visível na página do anúncio (use para achar a copy; ignore menus da Biblioteca):", anuncio.textoPagina]
      : []),
    "",
    "Transcrição com timestamps:",
    transcricao?.trechos?.length
      ? transcricao.trechos.map((t) => `[${tempo(t.inicio)}-${tempo(t.fim)}] ${t.texto}`).join("\n")
      : transcricao?.texto || "(sem áudio falado ou não é vídeo)",
    "</anuncio_concorrente>",
    "",
    "Analise esse anúncio do concorrente (copy, roteiro cena a cena e gancho) e escreva o direcionamento para a marca do cliente.",
  ];
  return linhas.join("\n");
}
