#!/usr/bin/env node
// Espião de anúncios da Bluma.
//
//   npm run espiao                                -> roda todos os concorrentes ativos do config.json
//   npm run espiao -- descobrir "spa dos pés em casa"  -> lista anunciantes de um nicho
//   npm run espiao -- --concorrente "Nome"        -> roda só um concorrente do config
//   npm run espiao -- --url "<link da Biblioteca>" -> analisa a página (view_all_page_id) ou o anúncio (id) do link
//   npm run espiao -- --ids 123,456               -> analisa anúncios específicos
//   npm run espiao -- --arquivo anuncios.json     -> analisa uma lista exportada (ex.: busca via MCP)
//   adicione --refazer para reanalisar anúncios que já têm pasta
import { mkdir, readFile, rm, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { alvosDeUrls, buscarAnuncios, normalizar, resumirAnunciantes } from "./lib/biblioteca.mjs";
import { baixar, coletarMidia, extrairAudio, extrairFrames, fecharNavegador } from "./lib/midia.mjs";
import { transcrever } from "./lib/transcricao.mjs";
import { analisarAnuncio } from "./lib/analise.mjs";
import { atualizarIndice, gravarReferencia, pastaDoAnuncio } from "./lib/saida.mjs";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raizProjeto = path.resolve(aqui, "..");

for (const arquivo of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(path.join(raizProjeto, arquivo));
  } catch {
    // arquivo ausente: segue com as variáveis do ambiente
  }
}

function lerArgs(argv) {
  const args = { comando: "rodar", termos: null, ids: [], urls: [], arquivo: null, concorrente: null, refazer: false, limite: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "descobrir") {
      args.comando = "descobrir";
      args.termos = argv[++i];
    } else if (a === "--ids") args.ids = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--arquivo") args.arquivo = argv[++i];
    else if (a === "--url") args.urls.push(argv[++i]);
    else if (a === "--concorrente") args.concorrente = argv[++i];
    else if (a === "--limite") args.limite = Number(argv[++i]);
    else if (a === "--refazer") args.refazer = true;
    else throw new Error(`Argumento desconhecido: ${a}`);
  }
  return args;
}

async function main() {
  const args = lerArgs(process.argv.slice(2));
  const config = JSON.parse(await readFile(path.join(aqui, "config.json"), "utf8"));
  const raizSaida = path.resolve(raizProjeto, process.env.ESPIAO_REFERENCIAS || config.pastaSaida || "referencias");

  if (args.comando === "descobrir") {
    if (!args.termos) throw new Error('Uso: npm run espiao -- descobrir "termos de busca"');
    const anuncios = await buscarAnuncios({
      termos: args.termos, pais: config.pais, status: config.status, somenteVideo: false, limite: args.limite || 200,
    });
    console.log(`\nAnunciantes para "${args.termos}" (${anuncios.length} anúncios lidos):\n`);
    console.table(resumirAnunciantes(anuncios).slice(0, 30));
    console.log('Copie os pageIds relevantes para "concorrentes" no espiao/config.json.');
    return;
  }

  const lote = await montarLote(args, config);
  console.log(`\n${lote.length} anúncio(s) na fila.\n`);
  const contextoMarca = await readFile(path.join(aqui, "bluma.md"), "utf8");

  let ok = 0;
  let falhas = 0;
  try {
    for (const [i, anuncio] of lote.entries()) {
      const rotulo = `[${i + 1}/${lote.length}] ${anuncio.pageName} ${anuncio.id}`;
      const pasta = pastaDoAnuncio(raizSaida, anuncio);
      if (!args.refazer && (await existe(path.join(pasta, "analise.json")))) {
        console.log(`${rotulo}: já analisado, pulando (use --refazer).`);
        continue;
      }
      try {
        await processar(anuncio, pasta, config, contextoMarca, (msg) => console.log(`${rotulo}: ${msg}`));
        ok++;
      } catch (erro) {
        falhas++;
        console.error(`${rotulo}: ERRO: ${erro.message}`);
      }
    }
  } finally {
    await fecharNavegador();
  }

  const total = await atualizarIndice(raizSaida);
  console.log(`\nPronto: ${ok} novo(s) analisado(s), ${falhas} com erro. Índice com ${total} referência(s): ${path.join(raizSaida, "README.md")}`);
  if (falhas) process.exitCode = 1;
}

async function montarLote(args, config) {
  if (args.arquivo) {
    const bruto = JSON.parse(await readFile(path.resolve(args.arquivo), "utf8"));
    const lista = Array.isArray(bruto) ? bruto : bruto.ads || bruto.data || [];
    return lista.map(normalizar);
  }
  const idsDeUrls = args.urls.map((u) => new URL(u).searchParams.get("id")).filter(Boolean);
  const ids = [...args.ids, ...idsDeUrls];
  if (ids.length) {
    return ids.map((id) => normalizar({ id, page_name: "avulsos" }));
  }

  const alvos = args.urls.length
    ? alvosDeUrls(args.urls)
    : config.concorrentes.filter((c) =>
        args.concorrente ? c.nome.toLowerCase().includes(args.concorrente.toLowerCase()) : c.ativo !== false,
      );
  if (!alvos.length) throw new Error("Nenhum concorrente ativo no espiao/config.json.");

  const porConcorrente = args.limite || config.anunciosPorConcorrente || 8;
  const lote = [];
  for (const alvo of alvos) {
    // Busca mais do que o necessário e fica com os que estão há mais tempo no ar:
    // anúncio que roda há semanas é o melhor sinal público de que está dando resultado.
    const anuncios = await buscarAnuncios({
      pageIds: alvo.pageIds, termos: alvo.termos, pais: alvo.pais || config.pais, status: config.status,
      somenteVideo: alvo.somenteVideo ?? config.somenteVideo, limite: porConcorrente * 4,
    });
    const escolhidos = deduplicar(anuncios)
      .sort((a, b) => (b.diasNoAr ?? 0) - (a.diasNoAr ?? 0))
      .slice(0, porConcorrente);
    console.log(`${alvo.nome}: ${anuncios.length} encontrados, ${escolhidos.length} selecionados.`);
    lote.push(...escolhidos);
  }
  return lote;
}

/** Remove variações com a mesma copy (comum: o mesmo criativo em vários conjuntos). */
function deduplicar(anuncios) {
  const vistos = new Set();
  return anuncios.filter((a) => {
    const chave = `${a.pageId}|${a.textos[0] ?? ""}|${a.titulos[0] ?? ""}`;
    if (a.textos.length && vistos.has(chave)) return false;
    vistos.add(chave);
    return true;
  });
}

async function processar(anuncio, pasta, config, contextoMarca, log) {
  log("abrindo anúncio na Biblioteca…");
  const midia = await coletarMidia(anuncio.snapshotUrl);
  if (midia.indisponivel && !midia.videos.length && !midia.imagens.length) {
    throw new Error(
      "a Biblioteca não mostrou este anúncio (sem impressões ainda, restrito por região ou removido). Tente de novo mais tarde.",
    );
  }
  if (!anuncio.textos.length && midia.textoPagina) anuncio.textoPagina = midia.textoPagina;

  await mkdir(pasta, { recursive: true });

  let transcricao = null;
  let frames = [];
  let duracao = null;
  let imagem = null;
  const arquivosMidia = {};

  if (midia.videos.length) {
    const video = path.join(pasta, "video.mp4");
    log("baixando vídeo…");
    await baixar(midia.videos[0], video);
    arquivosMidia.video = "video.mp4";
    ({ duracao, frames } = await extrairFrames(video, path.join(pasta, "frames"), {
      segundosEntreFrames: config.segundosEntreFrames, maxFrames: config.maxFrames,
    }));
    log(`${duracao.toFixed(1)}s, ${frames.length} frames. Transcrevendo…`);
    const audio = await extrairAudio(video, path.join(pasta, "audio.mp3"));
    if (audio) {
      transcricao = await transcrever(audio);
      await rm(audio, { force: true });
    }
  } else if (midia.imagens.length) {
    imagem = path.join(pasta, "imagem.jpg");
    log("criativo estático, baixando imagem…");
    await baixar(midia.imagens[0], imagem);
    arquivosMidia.imagem = "imagem.jpg";
  } else {
    log("nenhuma mídia encontrada na página; analisando só a copy.");
  }

  log("analisando copy e roteiro com o Claude Code (plano)…");
  const analise = await analisarAnuncio({
    anuncio, transcricao, frames, imagem, duracao, contextoMarca, pasta, modelo: config.modelo || undefined,
  });
  await gravarReferencia(pasta, { anuncio, analise, transcricao, midia: arquivosMidia });
  log(`ok (nota ${analise.nota}/10) -> ${path.relative(process.cwd(), pasta)}`);
}

async function existe(arquivo) {
  try {
    await stat(arquivo);
    return true;
  } catch {
    return false;
  }
}

main().catch((erro) => {
  console.error(`\nErro: ${erro.message}`);
  process.exit(1);
});
