// Transcreve o áudio do anúncio com timestamps por trecho, localmente, com faster-whisper
// (roda na sua máquina, sem custo de API). Instale com: pip install faster-whisper
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { fileURLToPath } from "node:url";

const exec = promisify(execFile);
const aqui = path.dirname(fileURLToPath(import.meta.url));

/** @returns {Promise<{texto: string, trechos: {inicio: number, fim: number, texto: string}[]}>} */
export async function transcrever(audio) {
  const script = path.join(aqui, "transcrever_local.py");
  const python = process.env.ESPIAO_PYTHON || (process.platform === "win32" ? "python" : "python3");
  try {
    const { stdout } = await exec(python, [script, audio], { maxBuffer: 20 * 1024 * 1024 });
    return JSON.parse(stdout);
  } catch (erro) {
    if (/No module named 'faster_whisper'/.test(String(erro.stderr))) {
      throw new Error("faster-whisper não instalado. Rode: pip install faster-whisper");
    }
    // A última linha do stderr do Python é a mensagem da exceção.
    const ultima = String(erro.stderr || erro.message).trim().split("\n").pop();
    throw new Error(`Transcrição falhou: ${ultima.slice(0, 400)}`);
  }
}

/** Formata segundos como 00:07. */
export function tempo(seg) {
  const s = Math.max(0, Math.floor(seg));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** Gera um arquivo .srt a partir dos trechos. */
export function paraSrt(trechos) {
  const ts = (seg) => {
    const ms = Math.round(seg * 1000);
    const h = String(Math.floor(ms / 3_600_000)).padStart(2, "0");
    const m = String(Math.floor((ms % 3_600_000) / 60_000)).padStart(2, "0");
    const s = String(Math.floor((ms % 60_000) / 1000)).padStart(2, "0");
    return `${h}:${m}:${s},${String(ms % 1000).padStart(3, "0")}`;
  };
  return trechos.map((t, i) => `${i + 1}\n${ts(t.inicio)} --> ${ts(t.fim)}\n${t.texto}\n`).join("\n");
}
