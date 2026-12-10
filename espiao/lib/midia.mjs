// Baixa o criativo (vídeo ou imagem) da página pública do anúncio e extrai
// frames e áudio com ffmpeg.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, readdir, writeFile, stat } from "node:fs/promises";
import path from "node:path";

const exec = promisify(execFile);

let navegador = null;

async function abrirNavegador() {
  if (navegador) return navegador;
  const { chromium } = await import("playwright");
  navegador = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined });
  return navegador;
}

export async function fecharNavegador() {
  if (navegador) await navegador.close();
  navegador = null;
}

// A Biblioteca às vezes não mostra o anúncio (ainda sem impressões, restrito por região ou removido).
const PAGINA_SEM_ANUNCIO = /não está na Biblioteca de Anúncios|isn't in the Ad Library|is not in the Ad Library/i;

/**
 * Abre a página do anúncio na Biblioteca e coleta as URLs de mídia e o texto visível.
 * @returns {Promise<{videos: string[], imagens: string[], poster: string|null, textoPagina: string, indisponivel: boolean}>}
 */
export async function coletarMidia(snapshotUrl) {
  const browser = await abrirNavegador();
  const contexto = await browser.newContext({
    locale: "pt-BR",
    viewport: { width: 1280, height: 1600 },
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  });
  const pagina = await contexto.newPage();
  const videosRede = new Set();
  pagina.on("response", (res) => {
    const tipo = res.headers()["content-type"] || "";
    if (tipo.startsWith("video/") && !res.url().startsWith("blob:")) videosRede.add(res.url());
  });

  try {
    await pagina.goto(snapshotUrl, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await pagina.waitForSelector("video, img[src*='scontent']", { timeout: 20_000 }).catch(() => {});
    await pagina.waitForTimeout(2500);

    const dados = await pagina.evaluate(() => {
      const videos = [...document.querySelectorAll("video")]
        .map((v) => v.currentSrc || v.src || v.querySelector("source")?.src)
        .filter((s) => s && !s.startsWith("blob:"));
      const poster = document.querySelector("video")?.poster || null;
      const imagens = [...document.querySelectorAll("img")]
        .filter((img) => img.naturalWidth >= 300 && /scontent/.test(img.src))
        .map((img) => img.src);
      return { videos, poster, imagens, textoPagina: document.body.innerText.slice(0, 8000) };
    });

    return {
      videos: [...new Set([...dados.videos, ...videosRede])],
      imagens: [...new Set(dados.imagens)],
      poster: dados.poster,
      textoPagina: dados.textoPagina,
      indisponivel: PAGINA_SEM_ANUNCIO.test(dados.textoPagina),
    };
  } finally {
    await contexto.close();
  }
}

export async function baixar(url, destino) {
  const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0" } });
  if (!res.ok) throw new Error(`Falha ao baixar mídia (HTTP ${res.status})`);
  await writeFile(destino, Buffer.from(await res.arrayBuffer()));
  return destino;
}

export async function duracaoSegundos(video) {
  const { stdout } = await exec("ffprobe", [
    "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", video,
  ]);
  return Number.parseFloat(stdout.trim()) || 0;
}

/** Extrai um frame a cada N segundos (limitado a maxFrames), nomeado pelo segundo. */
export async function extrairFrames(video, pastaFrames, { segundosEntreFrames = 2, maxFrames = 24 } = {}) {
  await mkdir(pastaFrames, { recursive: true });
  const duracao = await duracaoSegundos(video);
  const passo = Math.max(segundosEntreFrames, duracao / maxFrames);
  const frames = [];
  for (let t = 0; t < Math.max(duracao, 0.1) && frames.length < maxFrames; t += passo) {
    const nome = `t${String(Math.floor(t)).padStart(3, "0")}s.jpg`;
    const destino = path.join(pastaFrames, nome);
    await exec("ffmpeg", [
      "-y", "-loglevel", "error", "-ss", t.toFixed(2), "-i", video,
      "-frames:v", "1", "-vf", "scale=512:-2", "-q:v", "4", destino,
    ]);
    if (await existe(destino)) frames.push({ segundo: Math.floor(t), arquivo: destino });
  }
  return { duracao, frames };
}

/** Extrai o áudio em mp3 mono 16 kHz (pequeno o bastante para a API de transcrição). */
export async function extrairAudio(video, destino) {
  try {
    await exec("ffmpeg", [
      "-y", "-loglevel", "error", "-i", video, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "48k", destino,
    ]);
    return (await existe(destino)) ? destino : null;
  } catch {
    return null; // vídeo sem trilha de áudio
  }
}

export async function listarFrames(pastaFrames) {
  const nomes = (await readdir(pastaFrames).catch(() => [])).filter((n) => n.endsWith(".jpg")).sort();
  return nomes.map((n) => ({ segundo: Number.parseInt(n.slice(1, 4), 10), arquivo: path.join(pastaFrames, n) }));
}

async function existe(arquivo) {
  try {
    return (await stat(arquivo)).size > 0;
  } catch {
    return false;
  }
}
