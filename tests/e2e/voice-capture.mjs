import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { nativeVoiceFixture } from "./native-voice-fixture.mjs";
const stops = [],
  stoppedProfiles = [];
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, "http://fixture").pathname;
  if (pathname === "/capture.js" || pathname === "/api.js") {
    res.setHeader("Content-Type", "text/javascript");
    res.end(
      await readFile(
        "apps/web/dist/assets/" +
          (pathname === "/capture.js" ? "native-dictation.js" : "api.js"),
      ),
    );
    return;
  }
  if (req.url?.startsWith("/ui/")) {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    res.setHeader("Content-Type", "application/json");
    if (req.url.endsWith("/ping")) {
      res.end('{"active":true}');
      return;
    }
    if (req.url.endsWith("/stop")) {
      stops.push(JSON.parse(raw).id);
      stoppedProfiles.push(req.headers["x-nora-account"]);
      res.end('{"stopped":true}');
    } else if (req.url.endsWith("/offer")) res.end('{"sdp":"v=0 QA answer"}');
    else res.end('{"available":true}');
    return;
  }
  res.end("<!doctype html><title>Native capture QA</title>");
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext();
  await nativeVoiceFixture(context);
  await context.addInitScript(() =>
    Object.defineProperty(AbortSignal, "timeout", {
      value: undefined,
      configurable: true,
    }),
  );
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:" + server.address().port);
  const checks = await page.evaluate(async () => {
    const { NativeDictation } = await import("/capture.js");
    const captureSource = await (await fetch("/capture.js")).text();
    const apiPath = captureSource.match(/from "(\.\/api\.js[^"]*)"/)[1];
    const { bindRequestProfile } = await import(
      new URL(apiPath, location.href).href
    );
    bindRequestProfile("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
    const pending = [];
    let stopped = 0,
      ready = 0,
      done = 0,
      errors = 0;
    const texts = [];
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: () => new Promise((resolve) => pending.push(resolve)),
    });
    const stream = () => {
      const track = {
        stop() {
          stopped++;
        },
      };
      return { getTracks: () => [track], getAudioTracks: () => [track] };
    };
    const callbacks = {
      ready: () => {
        ready++;
      },
      done: () => {
        done++;
      },
      error: () => {
        errors++;
      },
      text: (text) => texts.push(text),
    };
    const until = async (fn) => {
      for (let i = 0; i < 400; i++) {
        if (fn()) return;
        await new Promise((r) => setTimeout(r, 10));
      }
      throw Error("condition not reached");
    };
    const old = new NativeDictation(callbacks),
      opening = old.start();
    await until(() => pending.length === 1);
    bindRequestProfile("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
    old.cancel();
    const fresh = new NativeDictation(callbacks),
      starting = fresh.start();
    await until(() => pending.length === 2);
    pending[0](stream());
    await opening;
    if (stopped !== 1 || ready !== 0) throw Error("late permission leaked");
    pending[1](stream());
    await starting;
    await until(() => texts.length > 0);
    if (
      ready !== 1 ||
      stopped !== 1 ||
      texts.at(-1) !== "Voici ma demande dictée."
    )
      throw Error("native transcript duplicated or old capture stopped fresh");
    await fresh.stop();
    if (stopped !== 2 || done !== 1) throw Error("capture not released");
    const bad = new NativeDictation(callbacks),
      badStart = bad.start();
    await until(() => pending.length === 3);
    pending[2](stream());
    await badStart;
    window.nativeVoicePeers.at(-1).channel.onmessage({
      data: JSON.stringify({ type: "error", error: { code: "QA" } }),
    });
    if (errors !== 1 || stopped !== 3)
      throw Error("native failure not fail-closed");
    const originalFetch = window.fetch.bind(window);
    window.fetch = (url, options) =>
      String(url).endsWith("/voice/native/ping")
        ? Promise.resolve(
            new Response(JSON.stringify({ active: false }), {
              headers: { "Content-Type": "application/json" },
            }),
          )
        : originalFetch(url, options);
    const lost = new NativeDictation(callbacks),
      lostStart = lost.start();
    await until(() => pending.length === 4);
    pending[3](stream());
    await lostStart;
    await until(() => errors === 2);
    if (stopped !== 4) throw Error("lost server lease left microphone open");
    window.fetch = originalFetch;
    const cancelled = new NativeDictation(callbacks);
    cancelled.cancel();
    await cancelled.start();
    if (pending.length !== 4)
      throw Error("cancelled capture opened microphone");
    return {
      nativeSessionAcknowledgedBeforeMicrophone: true,
      latePermissionReleased: true,
      capturesIsolated: true,
      streamingAndFinalWithoutDuplication: true,
      nativeFailureClosesCapture: true,
      heartbeatLossClosesCapture: true,
      cancellationBeforeStart: true,
    };
  });
  expect(Object.values(checks).every(Boolean)).toBe(true);
  await expect.poll(() => stops.length).toBeGreaterThanOrEqual(3);
  expect(stoppedProfiles[0]).toBe("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
  expect(
    stoppedProfiles
      .slice(1)
      .every((p) => p === "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"),
  ).toBe(true);
  checks.captureAccountPreservedAfterProfileSwitch = true;
  const report = {
    at: new Date().toISOString(),
    passed: true,
    simulatedNativePeer: true,
    checks,
  };
  await mkdir("qualification/voice", { recursive: true });
  await writeFile(
    "qualification/voice/native-capture-regression.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
}
