export interface VoiceTranscriber {
  status(): Promise<{ available: boolean; engine: string; maxSeconds: number }>;
  transcribe(audio: string, mime: string): Promise<{ text: string }>;
}
export class VoiceFailure extends Error {
  constructor(
    readonly code:
      "VOICE_BUSY" | "VOICE_UNAVAILABLE" | "VOICE_INVALID" | "VOICE_NO_SPEECH",
  ) {
    super(code);
  }
}
