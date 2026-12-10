#!/usr/bin/env node
// Interface do espião de anúncios. Servidor local (só 127.0.0.1), sem dependências.
//   npm run espiao:ui   ->  http://localhost:4321
import http from "node:http";
import { spawn, execFile } from "node:child_process";
import { createReadStream } from "node:fs";
import { readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const exec = promisify(execFile);
const aqui = path.dirname(fileURLToPath(import.meta.url));
const pastaEspiao = path.resolve(aqui, "..");
const raizProjeto = path.resolve(pastaEspiao, "..");
const arquivoConfig = path.join(pastaEspiao, "config.json");
const arquivoMarca = path.join(pastaEspiao, "bluma.md");
const PORTA = Number(process.env.PORT || process.env.ESPIAO_PORTA || 4321);

for (const arquivo of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(path.join(raizProjeto, arquivo));
  } catch {
    // sem arquivo de ambiente
  }
}

async function lerConfig() {
  return JSON.parse(await readFile(arquivoConfig, "utf8"));
}

async function raizReferencias() {
  const config = await lerConfig();
  return path.resolve(raizProjeto, process.env.ESPIAO_REFERENCIAS || config.pastaSaida || "referencias");
}

async function lerJson(arquivo, padrao = null) {
  try {
    return JSON.parse(await readFile(arquivo, "utf8"));
  } catch {
    return padrao;
  }
}

async function subpastas(dir) {
  const itens = await readdir(dir, { withFileTypes: true }).catch(() => []);
  return itens.filter((i) => i.isDirectory() && !i.name.startsWith("_")).map((i) => i.name).sort();
}

async function existe(arquivo) {
  try {
    await stat(arquivo);
    return true;
  } catch {
    return false;
  }
}

// ---------- Referências ----------

async function listarReferencias() {
  const raiz = await raizReferencias();
  const lista = [];
  for (const concorrente of await subpastas(raiz)) {
    for (const pastaAd of await subpastas(path.join(raiz, concorrente))) {
      const rel = `${concorrente}/${pastaAd}`;
      const pasta = path.join(raiz, rel);
      const anuncio = await lerJson(path.join(pasta, "anuncio.json"));
      const analise = await lerJson(path.join(pasta, "analise.json"));
      if (!anuncio || !analise) continue;
      const frames = (await readdir(path.join(pasta, "frames")).catch(() => [])).filter((f) => f.endsWith(".jpg")).sort();
      lista.push({
        rel,
        id: anuncio.id,
        anunciante: anuncio.pageName,
        inicio: anuncio.inicio,
        diasNoAr: anuncio.diasNoAr,
        nota: analise.nota,
        relevancia: analise.relevanciaParaBluma ?? null,
        categorias: analise.categorias || [],
        formato: analise.formato,
        gancho: analise.gancho?.texto || "",
        resumo: analise.resumo,
        video: (await existe(path.join(pasta, "video.mp4"))) ? `/midia/${rel}/video.mp4` : null,
        imagem: (await existe(path.join(pasta, "imagem.jpg"))) ? `/midia/${rel}/imagem.jpg` : null,
        capa: frames.length ? `/midia/${rel}/frames/${frames[Math.min(1, frames.length - 1)]}` : null,
      });
    }
  }
  return lista;
}

async function detalheReferencia(rel) {
  const raiz = await raizReferencias();
  const pasta = dentroDe(raiz, rel);
  if (!pasta) return null;
  const anuncio = await lerJson(path.join(pasta, "anuncio.json"));
  const analise = await lerJson(path.join(pasta, "analise.json"));
  if (!anuncio || !analise) return null;
  const frames = (await readdir(path.join(pasta, "frames")).catch(() => []))
    .filter((f) => f.endsWith(".jpg"))
    .sort()
    .map((f) => ({ segundo: Number.parseInt(f.slice(1, 4), 10), url: `/midia/${rel}/frames/${f}` }));
  return {
    rel,
    anuncio,
    analise,
    transcricao: await lerJson(path.join(pasta, "transcricao.json")),
    frames,
    video: (await existe(path.join(pasta, "video.mp4"))) ? `/midia/${rel}/video.mp4` : null,
    imagem: (await existe(path.join(pasta, "imagem.jpg"))) ? `/midia/${rel}/imagem.jpg` : null,
  };
}

/** Resolve um caminho relativo garantindo que ele não sai da pasta base. */
function dentroDe(base, rel) {
  const alvo = path.resolve(base, decodeURIComponent(rel));
  return alvo === base || alvo.startsWith(base + path.sep) ? alvo : null;
}

// ---------- Ambiente ----------

async function checarAmbiente() {
  const testar = async (cmd, args) => {
    try {
      const { stdout, stderr } = await exec(cmd, args, { timeout: 15_000, shell: process.platform === "win32" });
      return { ok: true, detalhe: (stdout || stderr).trim().split("\n")[0] };
    } catch {
      return { ok: false, detalhe: null };
    }
  };
  const python = process.env.ESPIAO_PYTHON || (process.platform === "win32" ? "python" : "python3");
  const [claude, ffmpeg, whisper] = await Promise.all([
    testar(process.env.ESPIAO_CLAUDE || "claude", ["--version"]),
    testar("ffmpeg", ["-version"]),
    testar(python, ["-c", "import faster_whisper; print(faster_whisper.__version__)"]),
  ]);
  let navegador = { ok: false, detalhe: null };
  try {
    const { chromium } = await import("playwright");
    const caminho = process.env.CHROMIUM_PATH || chromium.executablePath();
    navegador = { ok: await existe(caminho), detalhe: caminho };
  } catch {
    // playwright não instalado
  }
  return {
    itens: [
      { chave: "claude", nome: "Claude Code (análise no plano)", ...claude, dica: "Rode o INSTALAR e depois o LOGIN-CLAUDE, na pasta do espião (login uma vez só)." },
      { chave: "ffmpeg", nome: "ffmpeg (vídeo e áudio)", ...ffmpeg, dica: "brew install ffmpeg · winget install ffmpeg · apt install ffmpeg" },
      { chave: "whisper", nome: "faster-whisper (transcrição local)", ...whisper, dica: "pip install faster-whisper" },
      { chave: "navegador", nome: "Navegador do Playwright", ...navegador, dica: "npx playwright install chromium" },
      {
        chave: "meta", nome: "Token da Meta (opcional)", ok: Boolean(process.env.META_ACCESS_TOKEN),
        detalhe: process.env.META_ACCESS_TOKEN ? "busca direta pela API" : "sem token: a busca usa o conector Meta Ads via Claude Code",
        dica: "Opcional. Sem ele, a busca vai pelo conector Meta Ads do Claude.", opcional: true,
      },
    ],
  };
}

// ---------- Execuções ----------

const execucao = { ativa: false, linhas: [], ouvintes: new Set(), processo: null, inicio: null, fim: null, codigo: null };

function emitir(tipo, texto) {
  const evento = { tipo, texto, em: Date.now() };
  execucao.linhas.push(evento);
  if (execucao.linhas.length > 2000) execucao.linhas.shift();
  for (const res of execucao.ouvintes) res.write(`data: ${JSON.stringify(evento)}\n\n`);
}

function rodarProcesso(cmd, args, { stdin, json } = {}) {
  return new Promise((resolve) => {
    const env = { ...process.env, FORCE_COLOR: "0" };
    if (cmd !== process.execPath) {
      delete env.ANTHROPIC_API_KEY;
      delete env.ANTHROPIC_AUTH_TOKEN;
    }
    const filho = spawn(cmd, args, { cwd: raizProjeto, env, shell: process.platform === "win32" && cmd !== process.execPath });
    execucao.processo = filho;
    let resto = "";
    const linha = (l) => {
      if (!l.trim()) return;
      if (!json) return emitir("log", l);
      try {
        const ev = JSON.parse(l);
        if (ev.type === "assistant") {
          for (const b of ev.message?.content || []) {
            if (b.type === "text" && b.text.trim()) emitir("claude", b.text.trim());
            if (b.type === "tool_use") emitir("ferramenta", b.name.split("__").pop());
          }
        } else if (ev.type === "result") {
          const semLogin = ev.is_error && /not logged in|\/login/i.test(String(ev.result));
          emitir(
            ev.is_error ? "erro" : "claude",
            semLogin
              ? "O Claude Code não está logado. Na pasta do espião, dê dois cliques em LOGIN-CLAUDE (uma vez só) e depois clique em Rodar de novo."
              : ev.is_error ? `Claude Code: ${ev.result || ev.subtype}` : "Fila montada.",
          );
        }
      } catch {
        emitir("log", l);
      }
    };
    const ler = (d) => {
      resto += d;
      const partes = resto.split(/\r?\n/);
      resto = partes.pop();
      partes.forEach(linha);
    };
    filho.stdout.on("data", ler);
    filho.stderr.on("data", (d) => String(d).split(/\r?\n/).forEach((l) => l.trim() && emitir("erro", l)));
    filho.on("error", (e) => {
      emitir("erro", `Não foi possível iniciar ${cmd}: ${e.message}`);
      resolve(1);
    });
    filho.on("close", (codigo) => {
      if (resto) linha(resto);
      execucao.processo = null;
      resolve(codigo ?? 1);
    });
    if (stdin != null) filho.stdin.end(stdin);
    else filho.stdin.end();
  });
}

async function iniciarExecucao(pedido) {
  if (execucao.ativa) throw new Error("Já existe uma execução em andamento.");
  const config = await lerConfig();
  const pageIds = new Set();
  const ids = [];
  for (const nome of pedido.concorrentes || []) {
    const c = config.concorrentes.find((x) => x.nome === nome);
    (c?.pageIds || []).forEach((p) => pageIds.add(p));
  }
  for (const bruto of (pedido.links || "").split(/\s+/).filter(Boolean)) {
    if (/^\d{6,}$/.test(bruto)) {
      ids.push(bruto);
      continue;
    }
    try {
      const u = new URL(bruto);
      const pagina = u.searchParams.get("view_all_page_id");
      const anuncio = u.searchParams.get("id");
      if (pagina) pageIds.add(pagina);
      else if (anuncio) ids.push(anuncio);
    } catch {
      throw new Error(`Link inválido: ${bruto}`);
    }
  }
  if (!pageIds.size && !ids.length) throw new Error("Escolha ao menos um concorrente ou cole um link.");

  const limite = Number(pedido.limite) || config.anunciosPorConcorrente || 8;
  const extras = [...(pedido.refazer ? ["--refazer"] : [])];
  const cli = path.join(pastaEspiao, "cli.mjs");
  const raiz = await raizReferencias();

  Object.assign(execucao, { ativa: true, linhas: [], inicio: Date.now(), fim: null, codigo: null });
  emitir("etapa", `Iniciando: ${pageIds.size} página(s), ${ids.length} anúncio(s) avulso(s).`);

  (async () => {
    let codigo = 0;
    try {
      if (ids.length) {
        emitir("etapa", "Analisando anúncios avulsos…");
        codigo = await rodarProcesso(process.execPath, [cli, "--ids", ids.join(","), ...extras]);
      }
      if (pageIds.size && !execucao.cancelada) {
        if (process.env.META_ACCESS_TOKEN) {
          emitir("etapa", "Buscando anúncios pela API da Biblioteca…");
          const urls = [...pageIds].flatMap((p) => ["--url", `https://www.facebook.com/ads/library/?view_all_page_id=${p}&country=${config.pais}`]);
          codigo = (await rodarProcesso(process.execPath, [cli, ...urls, "--limite", String(limite), ...extras])) || codigo;
        } else {
          emitir("etapa", "Buscando anúncios pelo conector Meta Ads (Claude Code)…");
          const fila = path.join(raiz, "_fila.json");
          const servidores = (process.env.ESPIAO_MCP_META || "mcp__claude_ai_Meta_ads,mcp__Meta_ads").split(",");
          const prompt = `/espiao ${[...pageIds].join(" ")} --so-fila\nUse no máximo ${limite} anúncios por página. Grave a fila em ${path.relative(raizProjeto, fila)}.`;
          const r = await rodarProcesso(process.env.ESPIAO_CLAUDE || "claude", [
            "-p", "--output-format", "stream-json", "--verbose",
            "--permission-mode", "acceptEdits",
            "--allowedTools", "Read", ...servidores,
          ], { stdin: prompt, json: true });
          if (r === 0 && (await existe(fila)) && !execucao.cancelada) {
            emitir("etapa", "Baixando, transcrevendo e analisando…");
            codigo = (await rodarProcesso(process.execPath, [cli, "--arquivo", fila, ...extras])) || codigo;
          } else if (!execucao.cancelada) {
            emitir("erro", "A fila não foi criada. Confira se o conector Meta Ads está ativo no Claude, ou defina META_ACCESS_TOKEN.");
            codigo = r || 1;
          }
        }
      }
    } catch (erro) {
      emitir("erro", erro.message);
      codigo = 1;
    } finally {
      Object.assign(execucao, { ativa: false, fim: Date.now(), codigo, cancelada: false });
      emitir("fim", codigo === 0 ? "Concluído." : `Terminou com erros (código ${codigo}).`);
    }
  })();
}

// ---------- HTTP ----------

const tipos = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".mp4": "video/mp4", ".jpg": "image/jpeg", ".png": "image/png",
  ".svg": "image/svg+xml", ".md": "text/markdown; charset=utf-8", ".srt": "text/plain; charset=utf-8",
};

function enviarJson(res, status, dados) {
  res.writeHead(status, { "content-type": tipos[".json"], "cache-control": "no-store" });
  res.end(JSON.stringify(dados));
}

async function corpoJson(req) {
  let bruto = "";
  for await (const parte of req) {
    bruto += parte;
    if (bruto.length > 1_000_000) throw new Error("Corpo grande demais.");
  }
  return bruto ? JSON.parse(bruto) : {};
}

async function servirArquivo(req, res, arquivo) {
  let info;
  try {
    info = await stat(arquivo);
    if (!info.isFile()) throw new Error();
  } catch {
    res.writeHead(404).end("Não encontrado");
    return;
  }
  const tipo = tipos[path.extname(arquivo).toLowerCase()] || "application/octet-stream";
  const intervalo = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "");
  if (intervalo) {
    const inicio = intervalo[1] ? Number(intervalo[1]) : 0;
    const fim = intervalo[2] ? Math.min(Number(intervalo[2]), info.size - 1) : info.size - 1;
    res.writeHead(206, {
      "content-type": tipo, "accept-ranges": "bytes", "content-length": fim - inicio + 1,
      "content-range": `bytes ${inicio}-${fim}/${info.size}`,
    });
    createReadStream(arquivo, { start: inicio, end: fim }).pipe(res);
    return;
  }
  res.writeHead(200, { "content-type": tipo, "content-length": info.size, "accept-ranges": "bytes" });
  createReadStream(arquivo).pipe(res);
}

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const rota = url.pathname;
  try {
    // Bloqueia requisições de outros sites (a API só serve a própria interface).
    const origem = req.headers.origin;
    if (req.method !== "GET" && origem && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origem)) {
      return enviarJson(res, 403, { erro: "Origem não permitida." });
    }

    if (rota === "/api/referencias" && req.method === "GET") return enviarJson(res, 200, await listarReferencias());
    if (rota.startsWith("/api/referencias/") && req.method === "GET") {
      const d = await detalheReferencia(rota.slice("/api/referencias/".length));
      return d ? enviarJson(res, 200, d) : enviarJson(res, 404, { erro: "Referência não encontrada." });
    }
    if (rota === "/api/ambiente") return enviarJson(res, 200, await checarAmbiente());

    if (rota === "/api/config" && req.method === "GET") return enviarJson(res, 200, await lerConfig());
    if (rota === "/api/config" && req.method === "PUT") {
      const novo = await corpoJson(req);
      if (!Array.isArray(novo.concorrentes)) return enviarJson(res, 400, { erro: "Config inválida." });
      await writeFile(arquivoConfig, JSON.stringify(novo, null, 2) + "\n");
      return enviarJson(res, 200, novo);
    }
    if (rota === "/api/marca" && req.method === "GET") return enviarJson(res, 200, { texto: await readFile(arquivoMarca, "utf8") });
    if (rota === "/api/marca" && req.method === "PUT") {
      const { texto } = await corpoJson(req);
      if (typeof texto !== "string" || !texto.trim()) return enviarJson(res, 400, { erro: "Texto vazio." });
      await writeFile(arquivoMarca, texto);
      return enviarJson(res, 200, { ok: true });
    }

    if (rota === "/api/rodar" && req.method === "POST") {
      await iniciarExecucao(await corpoJson(req));
      return enviarJson(res, 202, { ok: true });
    }
    if (rota === "/api/rodar/parar" && req.method === "POST") {
      execucao.cancelada = true;
      execucao.processo?.kill();
      emitir("erro", "Execução interrompida.");
      return enviarJson(res, 200, { ok: true });
    }
    if (rota === "/api/rodar" && req.method === "GET") {
      return enviarJson(res, 200, { ativa: execucao.ativa, inicio: execucao.inicio, fim: execucao.fim, codigo: execucao.codigo });
    }
    if (rota === "/api/rodar/eventos") {
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
      for (const ev of execucao.linhas) res.write(`data: ${JSON.stringify(ev)}\n\n`);
      execucao.ouvintes.add(res);
      req.on("close", () => execucao.ouvintes.delete(res));
      return;
    }

    if (rota.startsWith("/midia/")) {
      const arquivo = dentroDe(await raizReferencias(), rota.slice("/midia/".length));
      if (!arquivo) return res.writeHead(403).end();
      return servirArquivo(req, res, arquivo);
    }

    const publico = path.join(aqui, "public");
    const arquivo = dentroDe(publico, rota === "/" ? "index.html" : rota.slice(1));
    if (!arquivo) return res.writeHead(403).end();
    return servirArquivo(req, res, arquivo);
  } catch (erro) {
    return enviarJson(res, 400, { erro: erro.message });
  }
});

const endereco = `http://localhost:${PORTA}`;
const abrirNavegador = process.argv.includes("--abrir");

function abrirNoNavegador() {
  const [cmd, args] =
    process.platform === "win32" ? ["cmd", ["/c", "start", "", endereco]]
    : process.platform === "darwin" ? ["open", [endereco]]
    : ["xdg-open", [endereco]];
  spawn(cmd, args, { stdio: "ignore", detached: true }).on("error", () => {}).unref();
}

servidor.on("error", (erro) => {
  if (erro.code === "EADDRINUSE") {
    // Já tem um espião rodando (ex.: atalho clicado duas vezes): só abre a página.
    console.log(`\n  O espião já está rodando em ${endereco}`);
    if (abrirNavegador) abrirNoNavegador();
    setTimeout(() => process.exit(0), 1500);
    return;
  }
  throw erro;
});

servidor.listen(PORTA, "127.0.0.1", () => {
  console.log(`\n  Espião de anúncios · Bluma\n  Abra ${endereco}\n\n  Deixe esta janela aberta enquanto usa. Para encerrar, feche-a ou aperte Ctrl+C.\n`);
  if (abrirNavegador) abrirNoNavegador();
});
