"""Transcrição local com faster-whisper. Uso: python3 transcrever_local.py audio.mp3
Instale com: pip install faster-whisper
Modelo configurável via WHISPER_MODEL (padrão: small).
O áudio é decodificado pelo ffmpeg (não pelo PyAV): versões novas do PyAV quebram o decode do faster-whisper."""
import json
import os
import subprocess
import sys

import numpy as np
from faster_whisper import WhisperModel


def ler_audio(arquivo):
    bruto = subprocess.run(
        ["ffmpeg", "-nostdin", "-v", "error", "-i", arquivo, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
        check=True,
        capture_output=True,
    ).stdout
    return np.frombuffer(bruto, dtype=np.float32)


modelo = WhisperModel(os.environ.get("WHISPER_MODEL", "small"), device="auto", compute_type="int8")
segmentos, _ = modelo.transcribe(ler_audio(sys.argv[1]), language="pt", vad_filter=True)
trechos = [{"inicio": s.start, "fim": s.end, "texto": s.text.strip()} for s in segmentos]
print(json.dumps({"texto": " ".join(t["texto"] for t in trechos), "trechos": trechos}, ensure_ascii=False))
