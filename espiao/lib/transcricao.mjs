// Transcreve o áudio do anúncio com timestamps por trecho.
// Motores: "openai" (Whisper via API, precisa de OPENAI_API_KEY) ou
// "local" (faster-whisper em Python, roda na sua máquina sem custo de API).
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const exec = promisify(execFile);
const aqui = path.dirname(fileURLToPath(import.meta.url));

/** @returns {Promise<{texto: string, trechos: {inicio: number, fim: number, texto: string}[]}>} */
export async function transcrever(audio, motor = "openai") {
  if (motor === "local") return transcreverLocal(audio);
  return transcreverOpenAI(audio);
}

async function transcreverOpenAI(audio) {
  const chave = process.env.OPENAI_API_KEY;
  if (!chave) {
    throw new Error('OPENAI_API_KEY não definido. Defina a chave ou use "transcricao": "local" no config.json.');
  }
  const form = new FormData();
  form.append("file", new Blob([await readFile(audio)], { type: "audio/mpeg" }), path.basename(audio));
  form.append("model", process.env.OPENAI_TRANSCRIBE_MODEL || "whisper-1");
  form.append("language", "pt");
  form.append("response_format", "verbose_json");
  form.append("timestamp_granularities[]", "segment");

  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { authorization: `Bearer ${chave}` },
    body: form,
  });
  const corpo = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Transcrição falhou: ${corpo.error?.message || res.status}`);
  return {
    texto: (corpo.text || "").trim(),
    trechos: (corpo.segments || []).map((s) => ({ inicio: s.start, fim: s.end, texto: s.text.trim() })),
  };
}

async function transcreverLocal(audio) {
  const script = path.join(aqui, "transcrever_local.py");
  const { stdout } = await exec("python3", [script, audio], { maxBuffer: 20 * 1024 * 1024 });
  return JSON.parse(stdout);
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
