"""Transcrição local com faster-whisper. Uso: python3 transcrever_local.py audio.mp3
Instale com: pip install faster-whisper
Modelo configurável via WHISPER_MODEL (padrão: small)."""
import json
import os
import sys

from faster_whisper import WhisperModel

modelo = WhisperModel(os.environ.get("WHISPER_MODEL", "small"), device="auto", compute_type="int8")
segmentos, _ = modelo.transcribe(sys.argv[1], language="pt", vad_filter=True)
trechos = [{"inicio": s.start, "fim": s.end, "texto": s.text.strip()} for s in segmentos]
print(json.dumps({"texto": " ".join(t["texto"] for t in trechos), "trechos": trechos}, ensure_ascii=False))
