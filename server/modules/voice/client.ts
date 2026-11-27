import http from "node:http";
import { VoiceFailure, type VoiceTranscriber } from "../../contracts/voice.js";
export class LocalVoiceClient implements VoiceTranscriber {
  constructor(private readonly socket = "/run/nora-voice/control.sock") {}
  private call<T>(path: string, body?: unknown): Promise<T> {
    return new Promise((resolve, reject) => {
      const payload = body === undefined ? undefined : JSON.stringify(body);
      const req = http.request(
        {
          socketPath: this.socket,
          path,
          method: payload ? "POST" : "GET",
          headers: {
            "Content-Type": "application/json",
            ...(payload
              ? { "Content-Length": Buffer.byteLength(payload) }
              : {}),
          },
        },
        (res) => {
          let content = "";
          res.setEncoding("utf8");
          res.on("data", (part: string) => {
            content += part;
            if (content.length > 50000) req.destroy();
          });
          res.on("end", () => {
            try {
              const value = JSON.parse(content) as T & {
                error?: { code?: string };
              };
              if (res.statusCode !== 200) {
                const code = value.error?.code;
                reject(
                  new VoiceFailure(
                    code === "VOICE_BUSY" ||
                      code === "VOICE_INVALID" ||
                      code === "VOICE_NO_SPEECH"
                      ? code
                      : "VOICE_UNAVAILABLE",
                  ),
                );
              } else resolve(value);
            } catch {
              reject(new VoiceFailure("VOICE_UNAVAILABLE"));
            }
          });
        },
      );
      req.setTimeout(115000, () => req.destroy());
      req.on("error", () => reject(new VoiceFailure("VOICE_UNAVAILABLE")));
      req.end(payload);
    });
  }
  async status() {
    return this.call<{
      available: boolean;
      engine: string;
      maxSeconds: number;
    }>("/status").catch(() => ({
      available: false,
      engine: "Whisper local",
      maxSeconds: 30,
    }));
  }
  transcribe(audio: string, mime: string) {
    return this.call<{ text: string }>("/transcribe", { audio, mime });
  }
}
