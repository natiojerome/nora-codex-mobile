import test from "node:test";
import { hasAudioSignal } from "../server/modules/voice/audio-signal.js";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, stat, chmod, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { LocalWhisper } from "../server/modules/voice/local.js";
import { VoiceFailure } from "../server/contracts/voice.js";
import { buildVoice } from "../server/interfaces/http/voice.js";
import { LocalVoiceClient } from "../server/modules/voice/client.js";
import { LocalMcpPolicy } from "../server/modules/mcp-connections/data/policy.js";
test("Local voice: bounded private Unix contract, validation, concurrency and no credential access", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-voice-test-"));
  const converter = path.join(folder, "converter"),
    binary = path.join(folder, "whisper"),
    model = path.join(folder, "model");
  try {
    await writeFile(
      converter,
      `#!${process.execPath}
const fs=require('node:fs');if(!process.argv.includes('file,pipe'))process.exit(1);const silent=fs.readFileSync(process.argv[process.argv.indexOf('-i')+1],'utf8')==='silence';const wav=Buffer.alloc(44+640);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(16000,24);wav.writeUInt32LE(32000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(640,40);if(!silent)for(let i=44;i<wav.length;i+=2)wav.writeInt16LE(256,i);fs.writeFileSync(process.argv.at(-1),wav);`,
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
      await assert.rejects(
        () =>
          client.transcribe(
            Buffer.from("silence").toString("base64"),
            "audio/webm",
          ),
        (error) =>
          error instanceof VoiceFailure && error.code === "VOICE_NO_SPEECH",
      );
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

test("Decoded PCM signal gate rejects invalid audio, ignores metadata and keeps quiet signal", () => {
  assert.throws(() => hasAudioSignal(Buffer.from("not wav")), VoiceFailure);
  const wav = Buffer.alloc(44 + 640);
  wav.write("RIFF");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(16000, 24);
  wav.writeUInt32LE(32000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(640, 40);
  assert.equal(hasAudioSignal(wav), false);
  for (let i = 44; i < wav.length; i += 2) wav.writeInt16LE(64, i);
  assert.equal(hasAudioSignal(wav), true);
  wav.writeUInt32LE(100000, 40);
  assert.throws(() => hasAudioSignal(wav), VoiceFailure);
});
