import { lstat, chmod } from "node:fs/promises";
import path from "node:path";
import { LocalWhisper } from "../modules/voice/local.js";
import { buildVoice } from "../interfaces/http/voice.js";
async function main() {
  if (process.getuid?.() === 0) throw Error("Voice must run without root");
  const socket =
    process.env.NORA_VOICE_SOCKET ?? "/run/nora-voice/control.sock";
  const dir = await lstat(path.dirname(socket));
  if (
    !dir.isDirectory() ||
    dir.isSymbolicLink() ||
    dir.mode & 0o022 ||
    dir.uid !== process.getuid?.()
  )
    throw Error("Private voice runtime required");
  const voice = new LocalWhisper(
    process.env.NORA_WHISPER_BIN ?? "/opt/nora/voice/bin/whisper-cli",
    process.env.NORA_WHISPER_MODEL ??
      "/opt/nora/voice/models/ggml-small-q5_1.bin",
  );
  if (!(await voice.status()).available) throw Error("Voice assets missing");
  const app = buildVoice(voice);
  await app.listen({ path: socket });
  await chmod(socket, 0o660);
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, () => {
      void app.close();
    });
}
main().catch(() => {
  console.error('{"event":"voice_startup_failed"}');
  process.exitCode = 1;
});
