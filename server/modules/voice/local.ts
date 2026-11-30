import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, writeFile, readFile, rm, access } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { VoiceFailure, type VoiceTranscriber } from "../../contracts/voice.js";
import { hasAudioSignal } from "./audio-signal.js";
const run = promisify(execFile);
export class LocalWhisper implements VoiceTranscriber {
  private busy = false;
  constructor(
    private readonly binary: string,
    private readonly model: string,
    private readonly ffmpeg = "/usr/bin/ffmpeg",
  ) {}
  async status() {
    const available = await Promise.all(
      [this.binary, this.model, this.ffmpeg].map((file) =>
        access(file).then(
          () => true,
          () => false,
        ),
      ),
    );
    return {
      available: available.every(Boolean),
      engine: "Whisper local",
      maxSeconds: 30,
    };
  }
  async transcribe(audio: string, mime: string) {
    if (this.busy) throw new VoiceFailure("VOICE_BUSY");
    if (
      !["audio/webm", "audio/ogg", "audio/mp4", "audio/wav"].includes(mime) ||
      audio.length > 700000 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(audio)
    )
      throw new VoiceFailure("VOICE_INVALID");
    const bytes = Buffer.from(audio, "base64");
    if (!bytes.length || bytes.length > 500000)
      throw new VoiceFailure("VOICE_INVALID");
    if (!(await this.status()).available)
      throw new VoiceFailure("VOICE_UNAVAILABLE");
    this.busy = true;
    let folder: string | undefined;
    try {
      folder = await mkdtemp(path.join(os.tmpdir(), "nora-audio-"));
      const input = path.join(folder, "input"),
        wav = path.join(folder, "audio.wav"),
        out = path.join(folder, "transcript");
      await writeFile(input, bytes, { mode: 0o600 });
      const limits = {
        timeout: 90000,
        maxBuffer: 65536,
        env: {
          PATH: "/usr/bin:/bin",
          LANG: "C.UTF-8",
          LD_LIBRARY_PATH: path.dirname(this.binary),
          OMP_NUM_THREADS: "1",
          OPENBLAS_NUM_THREADS: "1",
        },
      };
      await run(
        this.ffmpeg,
        [
          "-nostdin",
          "-v",
          "error",
          "-protocol_whitelist",
          "file,pipe",
          "-i",
          input,
          "-t",
          "30",
          "-threads",
          "1",
          "-ar",
          "16000",
          "-ac",
          "1",
          "-c:a",
          "pcm_s16le",
          wav,
        ],
        { ...limits, timeout: 15000 },
      );
      if (!hasAudioSignal(await readFile(wav)))
        throw new VoiceFailure("VOICE_NO_SPEECH");
      await run(
        this.binary,
        [
          "-m",
          this.model,
          "-f",
          wav,
          "-l",
          "fr",
          "-t",
          "1",
          "-otxt",
          "-of",
          out,
          "-np",
          "-nt",
        ],
        limits,
      );
      const text = (await readFile(out + ".txt", "utf8"))
        .trim()
        .slice(0, 12000);
      if (!text || /^\[.*\]$/.test(text))
        throw new VoiceFailure("VOICE_NO_SPEECH");
      return { text };
    } catch (e) {
      if (e instanceof VoiceFailure) throw e;
      throw new VoiceFailure("VOICE_UNAVAILABLE");
    } finally {
      if (folder) await rm(folder, { recursive: true, force: true });
      this.busy = false;
    }
  }
}
