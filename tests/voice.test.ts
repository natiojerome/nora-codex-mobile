import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, stat, chmod, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { LocalWhisper } from "../server/modules/voice/local.js";
import { VoiceFailure } from "../server/contracts/voice.js";
import { buildVoice } from "../server/interfaces/http/voice.js";
import { LocalVoiceClient } from "../server/modules/voice/client.js";
import { LocalMcpPolicy } from "../server/modules/remote-data/policy.js";
test("Local voice: bounded private Unix contract, validation, concurrency and no credential access", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-voice-test-"));
  const converter = path.join(folder, "converter"),
    binary = path.join(folder, "whisper"),
    model = path.join(folder, "model");
  try {
    await writeFile(
      converter,
      `#!${process.execPath}
const fs=require('node:fs');if(!process.argv.includes('file,pipe'))process.exit(1);fs.writeFileSync(process.argv.at(-1),'fixture');`,
      { mode: 0o700 },
    );
    await writeFile(
      binary,
      `#!${process.execPath}
const fs=require('node:fs');if(process.argv[process.argv.indexOf('-t')+1]!=='1')process.exit(1);setTimeout(()=>fs.writeFileSync(process.argv[process.argv.indexOf('-of')+1]+'.txt','Bonjour Nora, voici une demande.'),100);`,
      { mode: 0o700 },
    );
    await writeFile(model, "fixture");
    const voice = new LocalWhisper(binary, model, converter);
    assert.equal((await voice.status()).available, true);
    await assert.rejects(() => voice.transcribe("abc", "text/plain"));
    await assert.rejects(() => voice.transcribe("%%%", "audio/webm"));
    const app = buildVoice(voice),
      socket = path.join(folder, "control.sock");
    await app.listen({ path: socket });
    await chmod(socket, 0o600);
    const client = new LocalVoiceClient(socket);
    try {
      assert.equal((await client.status()).available, true);
      const pending = client.transcribe(
        Buffer.from("synthetic").toString("base64"),
        "audio/webm",
      );
      await new Promise((resolve) => setTimeout(resolve, 30));
      await assert.rejects(
        () => voice.transcribe("YWJj", "audio/webm"),
        (e) => e instanceof VoiceFailure && e.code === "VOICE_BUSY",
      );
      assert.equal((await pending).text, "Bonjour Nora, voici une demande.");
      assert.equal(
        (
          await app.inject({
            url: "/status",
            headers: { origin: "https://evil.test" },
          })
        ).statusCode,
        403,
      );
    } finally {
      await app.close();
    }
    const privateDir = path.join(folder, "state");
    await mkdir(privateDir, { mode: 0o700 });
    const policy = new LocalMcpPolicy(path.join(privateDir, "policy.json"));
    assert.equal((await policy.status()).projectTools, false);
    await policy.save(true);
    assert.equal((await policy.status()).projectTools, true);
    assert.equal(
      (await stat(path.join(privateDir, "policy.json"))).mode & 0o777,
      0o600,
    );
    await chmod(path.join(privateDir, "policy.json"), 0o644);
    await assert.rejects(() => policy.status());
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
