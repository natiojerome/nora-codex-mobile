"""Reproduce the short synthetic French voice qualification, using installed local tools.

No credentials are handled by Python. probe.mjs reads the existing private
OpenRouter credential, uses it only in process memory and deletes its Codex home.
This is qualification code, not the future mobile voice implementation.
"""

import json
import os
from pathlib import Path
import subprocess
import time

ROOT = Path(__file__).resolve().parent
CACHE = Path(os.environ.get("NORA_VOICE_TEST_CACHE", Path.home() / ".cache/nora-voice-test"))
CORES = set(sorted(os.sched_getaffinity(0))[:2])
TEXT = "Bonjour Nora. Lis le fichier mission. Donne le statut et le code."
TIMINGS = {}


def run(name, args, *, text=None, timeout=60):
    start = time.monotonic()
    completed = subprocess.run(
        [str(a) for a in args], input=text, text=True, capture_output=True,
        timeout=timeout, preexec_fn=lambda: os.sched_setaffinity(0, CORES),
    )
    TIMINGS[name] = round(time.monotonic() - start, 3)
    if completed.returncode:
        raise RuntimeError(f"{name} failed (exit {completed.returncode}); inspect its bounded test logs")
    return completed.stdout


def tts(name, text, output):
    return run(name, [CACHE / "piper/piper", "-m", CACHE / "fr_FR-siwis-medium.onnx",
                      "-c", CACHE / "fr_FR-siwis-medium.compat.json", "-f", output], text=text + "\n")


def pcm(name, source, output):
    run(name, ["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", source,
               "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", output])


def asr(name, source, prefix):
    run(name, [CACHE / "whisper.cpp/build/bin/whisper-cli", "-m",
               CACHE / "whisper.cpp/models/ggml-base.bin", "-f", source,
               "-l", "fr", "-t", "2", "-otxt", "-of", prefix, "-np"])
    return Path(str(prefix) + ".txt").read_text().strip()


if __name__ == "__main__":
    if "--live" not in os.sys.argv:
        raise SystemExit("Not run. Pass --live to explicitly start real free-model requests.")
    (ROOT / "audio").mkdir(exist_ok=True)
    tts("synthetic_input", TEXT, ROOT / "audio/input-neural.wav")
    pcm("input_conversion", ROOT / "audio/input-neural.wav", ROOT / "audio/input.wav")
    transcript = asr("input_asr", ROOT / "audio/input.wav", ROOT / "audio/input")
    assert all(word in transcript.lower() for word in ("mission", "statut", "code")), transcript
    run("codex_provider", ["node", ROOT / "probe.mjs"], timeout=240)
    model = json.loads((ROOT / "pipeline-model.json").read_text())
    assert model["pipeline"]["passed"]
    answer = (ROOT / "audio/answer.txt").read_text().strip()
    tts("output_tts", answer, ROOT / "audio/response.wav")
    run("mp3", ["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", ROOT / "audio/response.wav",
                "-codec:a", "libmp3lame", "-q:a", "3", ROOT / "audio/response.mp3"])
    pcm("output_conversion", ROOT / "audio/response.wav", ROOT / "audio/response-asr.wav")
    output_transcript = asr("output_asr", ROOT / "audio/response-asr.wav", ROOT / "audio/response")
    assert model["pipeline"]["expectedCode"] in output_transcript
    run("audio_decode", ["ffmpeg", "-nostdin", "-v", "error", "-i", ROOT / "audio/response.mp3", "-f", "null", "-"])
    (ROOT / "rerun-timings.json").write_text(json.dumps(TIMINGS, indent=2))
    print(json.dumps({"passed": True, "synthetic_audio": True, "timings": TIMINGS}, indent=2))
