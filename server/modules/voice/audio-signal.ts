import { VoiceFailure } from "../../contracts/voice.js";

/** ffmpeg's decoded mono PCM16, never compressed bytes or WAV metadata. */
export function hasAudioSignal(wav: Buffer): boolean {
  if (
    wav.length < 44 ||
    wav.toString("ascii", 0, 4) !== "RIFF" ||
    wav.toString("ascii", 8, 12) !== "WAVE"
  )
    throw new VoiceFailure("VOICE_INVALID");
  let pcm = false;
  for (let offset = 12; offset + 8 <= wav.length;) {
    const kind = wav.toString("ascii", offset, offset + 4);
    const size = wav.readUInt32LE(offset + 4),
      start = offset + 8;
    if (size > wav.length - start) throw new VoiceFailure("VOICE_INVALID");
    if (kind === "fmt ") {
      pcm =
        size >= 16 &&
        wav.readUInt16LE(start) === 1 &&
        wav.readUInt16LE(start + 2) === 1 &&
        wav.readUInt32LE(start + 4) === 16000 &&
        wav.readUInt16LE(start + 14) === 16;
    }
    if (kind === "data") {
      if (!pcm || size % 2) throw new VoiceFailure("VOICE_INVALID");
      // Conservative -60 dBFS floor over 20 ms. This rejects digital/near silence,
      // not arbitrary background noise; it is deliberately not a speech detector.
      for (let at = start; at + 640 <= start + size; at += 640) {
        let energy = 0;
        for (let sample = at; sample < at + 640; sample += 2)
          energy += wav.readInt16LE(sample) ** 2;
        if (energy / 320 >= (32768 * 0.001) ** 2) return true;
      }
      return false;
    }
    offset = start + size + (size % 2);
  }
  throw new VoiceFailure("VOICE_INVALID");
}
