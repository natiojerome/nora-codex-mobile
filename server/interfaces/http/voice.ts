import Fastify from "fastify";
import { z } from "zod";
import { VoiceFailure, type VoiceTranscriber } from "../../contracts/voice.js";
export function buildVoice(voice: VoiceTranscriber) {
  const app = Fastify({ logger: false, bodyLimit: 750000 });
  app.addHook("onRequest", async (req, res) => {
    if (req.headers.origin)
      return res.code(403).send({ error: { code: "ORIGIN_DENIED" } });
  });
  app.setErrorHandler((e, _req, res) =>
    res
      .code(
        e instanceof VoiceFailure && e.code === "VOICE_BUSY"
          ? 429
          : e instanceof z.ZodError ||
              (e instanceof VoiceFailure && e.code === "VOICE_INVALID")
            ? 400
            : 503,
      )
      .send({
        error: {
          code: e instanceof VoiceFailure ? e.code : "VOICE_UNAVAILABLE",
        },
      }),
  );
  app.get("/status", () => voice.status());
  app.post("/transcribe", (req) => {
    const b = z
      .strictObject({
        audio: z.string().max(700000),
        mime: z.enum(["audio/webm", "audio/ogg", "audio/mp4", "audio/wav"]),
      })
      .parse(req.body);
    return voice.transcribe(b.audio, b.mime);
  });
  return app;
}
