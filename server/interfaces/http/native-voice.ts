import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { NativeVoice } from "../../contracts/native-voice.js";
import { VoiceFailure } from "../../contracts/voice.js";
export function registerNativeVoice(
  app: FastifyInstance,
  voice: NativeVoice,
  prefix: string,
) {
  app.get(prefix + "/status", () => voice.status());
  const id = z.string().uuid();
  app.post(prefix + "/offer", { bodyLimit: 70000 }, async (req, res) => {
    const body = z
      .strictObject({ id, sdp: z.string().min(5).max(65536).startsWith("v=0") })
      .parse(req.body);
    try {
      return await voice.start(body.id, body.sdp);
    } catch (error) {
      if (error instanceof VoiceFailure)
        return res
          .code(
            error.code === "VOICE_BUSY"
              ? 429
              : error.code === "VOICE_INVALID"
                ? 400
                : 503,
          )
          .send({ error: { code: error.code } });
      throw error;
    }
  });
  app.post(prefix + "/ping", async (req) => {
    const body = z.strictObject({ id }).parse(req.body);
    return { active: await voice.isActive(body.id) };
  });
  app.post(prefix + "/stop", async (req) => {
    const body = z.strictObject({ id }).parse(req.body);
    await voice.stop(body.id);
    return { stopped: true };
  });
}
