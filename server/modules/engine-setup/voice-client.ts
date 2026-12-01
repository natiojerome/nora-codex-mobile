import type { NativeVoice } from "../../contracts/native-voice.js";
import { VoiceFailure } from "../../contracts/voice.js";
import { callControl, ControlFailure } from "./socket.js";
export class LocalNativeVoice implements NativeVoice {
  constructor(
    private readonly socket = "/run/nora-engine-setup/control.sock",
    private readonly profile: () => string | undefined = () => undefined,
  ) {}
  async status() {
    return callControl<{
      available: boolean;
      engine: string;
      maxSeconds: number;
    }>(this.socket, "/voice/native/status", undefined, this.profile()).catch(
      () => ({
        available: false,
        engine: "Voix Codex · ChatGPT",
        maxSeconds: 30,
      }),
    );
  }
  async start(id: string, sdp: string) {
    try {
      return await callControl<{ sdp: string }>(
        this.socket,
        "/voice/native/offer",
        { id, sdp },
        this.profile(),
      );
    } catch (e) {
      throw new VoiceFailure(
        e instanceof ControlFailure && e.code === "VOICE_BUSY"
          ? "VOICE_BUSY"
          : "VOICE_UNAVAILABLE",
      );
    }
  }
  async isActive(id: string) {
    return (
      await callControl<{ active: boolean }>(
        this.socket,
        "/voice/native/ping",
        { id },
        this.profile(),
      )
    ).active;
  }
  async stop(id: string) {
    await callControl(
      this.socket,
      "/voice/native/stop",
      { id },
      this.profile(),
    );
  }
}
