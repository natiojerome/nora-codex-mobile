import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Personas } from "../../application/personas.js";
export function registerPersonas(app: FastifyInstance, personas: Personas) {
  const sessionId = z.string().uuid().optional();
  app.get("/v1/personas", (req) =>
    personas.read(z.strictObject({ sessionId }).parse(req.query).sessionId),
  );
  app.post("/v1/personas", { bodyLimit: 80000 }, (req) => {
    const input = z
      .strictObject({
        sessionId,
        scope: z.enum(["installation", "project", "conversation"]),
        expectedRevision: z.string().regex(/^[a-f0-9]{64}$/),
        document: z
          .strictObject({
            mode: z.enum(["inherit", "base", "custom"]),
            name: z.string().trim().min(1).max(80),
            instructions: z.string().trim().max(12000),
            preferences: z.strictObject({
              language: z.enum(["auto", "fr", "en"]).optional(),
              tone: z.enum(["neutral", "direct", "warm"]).optional(),
              verbosity: z.enum(["balanced", "concise", "detailed"]).optional(),
            }),
          })
          .refine((d) =>
            d.mode === "custom"
              ? d.instructions.length > 0
              : d.instructions.length === 0,
          ),
      })
      .parse(req.body);
    return personas.write(
      input.sessionId,
      input.scope,
      input.expectedRevision,
      input.document,
    );
  });
}
