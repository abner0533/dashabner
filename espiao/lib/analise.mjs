// Analisa copy, roteiro e direcionamento de um anúncio com o Claude.
// Recebe a copy do anúncio, a transcrição com timestamps e frames do vídeo.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { readFile } from "node:fs/promises";
import { tempo } from "./transcricao.mjs";

const MODELO = process.env.ESPIAO_MODELO || "claude-opus-5-5";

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

let cliente = null;

/**
 * @param {{anuncio: ReturnType<import('./biblioteca.mjs').normalizar>,
 *          transcricao: {texto: string, trechos: {inicio:number,fim:number,texto:string}[]} | null,
 *          frames: {segundo:number, arquivo:string}[], imagem?: string|null,
 *          duracao: number|null, contextoMarca: string}} entrada
 */
export async function analisarAnuncio(entrada) {
  cliente ??= new Anthropic();
  const { anuncio, transcricao, frames, imagem, duracao, contextoMarca } = entrada;

  const conteudo = [];
  for (const f of frames) {
    conteudo.push({ type: "text", text: `Frame em ${tempo(f.segundo)}` });
    conteudo.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: await b64(f.arquivo) } });
  }
  if (imagem) {
    conteudo.push({ type: "text", text: "Criativo estático do anúncio:" });
    conteudo.push({ type: "image", source: { type: "base64", media_type: tipoImagem(imagem), data: await b64(imagem) } });
  }
  conteudo.push({ type: "text", text: montarPedido(anuncio, transcricao, duracao, contextoMarca) });

  const resposta = await cliente.beta.messages.parse({
    model: MODELO,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "high", format: betaZodOutputFormat(Analise) },
    system: SISTEMA,
    messages: [{ role: "user", content: conteudo }],
  });

  if (resposta.stop_reason === "refusal") {
    throw new Error(`Análise recusada pelo modelo (${resposta.stop_details?.category ?? "sem categoria"}).`);
  }
  if (!resposta.parsed_output) throw new Error(`Análise sem saída estruturada (stop_reason: ${resposta.stop_reason}).`);
  return resposta.parsed_output;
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

async function b64(arquivo) {
  return (await readFile(arquivo)).toString("base64");
}

function tipoImagem(arquivo) {
  if (arquivo.endsWith(".png")) return "image/png";
  if (arquivo.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}
