import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
const source = await readFile("apps/web/dist/assets/voice-capture.js");
const server = createServer((req, res) => {
  if (req.url === "/capture.js") {
    res.setHeader("Content-Type", "text/javascript");
    res.end(source);
  } else res.end("<!doctype html><title>Capture QA</title>");
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:" + server.address().port);
  const checks = await page.evaluate(async () => {
    const { MicrophoneCapture } = await import("/capture.js");
    let pending,
      device,
      options,
      stops = 0,
      ready = 0,
      errors = 0;
    const audio = [];
    const stream = () => ({
      getTracks: () => [
        {
          stop: () => {
            stops++;
          },
        },
      ],
    });
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: (constraints) => {
        options = constraints;
        return new Promise((resolve) => {
          pending = resolve;
        });
      },
    });
    window.MediaRecorder = class {
      static isTypeSupported() {
        return true;
      }
      state = "inactive";
      mimeType = "audio/webm;codecs=opus";
      constructor(s, config) {
        this.config = config;
        device = this;
      }
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        // The final chunk arrives after stop() but before onstop.
        queueMicrotask(() => {
          this.ondataavailable({ data: new Blob(["final"]) });
          this.onstop();
        });
      }
    };
    const callbacks = {
      ready: () => {
        ready++;
      },
      error: () => {
        errors++;
      },
      limit: () => {},
      audio: (blob) => {
        audio.push(blob);
      },
    };
    const first = new MicrophoneCapture(callbacks);
    const opening = first.start();
    first.cancel();
    pending(stream());
    await opening;
    if (ready !== 0 || stops !== 1 || audio.length)
      throw Error("late permission leaked");
    const capture = new MicrophoneCapture(callbacks);
    const start = capture.start();
    pending(stream());
    await start;
    if (
      device.config.audioBitsPerSecond !== 64000 ||
      !options.audio.autoGainControl
    )
      throw Error("capture quality");
    device.ondataavailable({ data: new Blob(["first"]) });
    capture.stop();
    await new Promise((r) => setTimeout(r, 0));
    if (
      audio.length !== 1 ||
      (await audio[0].text()) !== "firstfinal" ||
      stops !== 2
    )
      throw Error("final chunk lost");
    const failed = new MicrophoneCapture(callbacks);
    const failStart = failed.start();
    pending(stream());
    await failStart;
    device.ondataavailable({ data: new Blob(["partial"]) });
    device.onerror();
    await new Promise((r) => setTimeout(r, 0));
    if (errors !== 1 || audio.length !== 1)
      throw Error("partial submitted after failure");
    const old = new MicrophoneCapture(callbacks);
    const oldStart = old.start();
    pending(stream());
    await oldStart;
    old.cancel();
    const fresh = new MicrophoneCapture(callbacks);
    const freshStart = fresh.start();
    pending(stream());
    await freshStart;
    const before = stops;
    await new Promise((r) => setTimeout(r, 0));
    if (stops !== before || audio.length !== 1)
      throw Error("old callback stopped new microphone");
    fresh.cancel();
    await new Promise((r) => setTimeout(r, 0));
    return {
      permissionCancellation: true,
      lastChunkPreserved: true,
      captureQuality: true,
      failedAudioDiscarded: true,
      streamsIsolated: true,
    };
  });
  expect(Object.values(checks).every(Boolean)).toBe(true);
  const report = {
    at: new Date().toISOString(),
    passed: true,
    simulatedRecorder: true,
    checks,
  };
  await writeFile(
    "qualification/voice/capture-regression.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
