/** One recording owns its stream and callbacks, including delayed permission replies. */
export class MicrophoneCapture {
  private stream: MediaStream | undefined;
  private recorder?: MediaRecorder;
  private timer?: ReturnType<typeof setTimeout>;
  private cancelled = false;
  private failed = false;
  constructor(
    private readonly callbacks: {
      ready(): void;
      audio(blob: Blob): void;
      error(error: Error): void;
      limit(): void;
    },
  ) {}
  async start() {
    try {
      // Prevent Nora's spoken response from becoming the next dictation.
      window.speechSynthesis?.cancel();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: { ideal: 1 },
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      this.stream = stream;
      if (this.cancelled) {
        this.release();
        return;
      }
      const mime = [
        "audio/webm;codecs=opus",
        "audio/ogg;codecs=opus",
        "audio/mp4",
      ].find((type) => MediaRecorder.isTypeSupported(type));
      if (!mime)
        throw Error("Format microphone non pris en charge par ce navigateur.");
      const recorder = new MediaRecorder(stream, {
        mimeType: mime,
        audioBitsPerSecond: 64000,
      });
      this.recorder = recorder;
      const chunks: Blob[] = [];
      let bytes = 0;
      recorder.ondataavailable = ({ data }) => {
        if (this.cancelled || this.failed || !data.size) return;
        bytes += data.size;
        if (bytes > 500000) {
          this.fail(
            Error(
              "Enregistrement trop volumineux. Dicte une phrase plus courte.",
            ),
          );
          return;
        }
        chunks.push(data);
      };
      recorder.onerror = () =>
        this.fail(Error("L’enregistrement s’est interrompu. Réessaie."));
      recorder.onstop = () => {
        this.release();
        if (this.cancelled || this.failed) return;
        if (!bytes) {
          this.fail(
            Error("Aucun son enregistré. Vérifie le microphone puis réessaie."),
          );
          return;
        }
        this.callbacks.audio(
          new Blob(chunks, { type: recorder.mimeType || mime }),
        );
      };
      recorder.start(1000);
      this.timer = setTimeout(() => {
        this.callbacks.limit();
        this.stop();
      }, 30000);
      this.callbacks.ready();
    } catch (error) {
      if (!this.cancelled) this.fail(error as Error);
      else this.release();
    }
  }
  stop() {
    if (this.recorder?.state !== "inactive") this.recorder?.stop();
  }
  cancel() {
    this.cancelled = true;
    this.stop();
    this.release();
  }
  private release() {
    clearTimeout(this.timer);
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = undefined;
  }
  private fail(error: Error) {
    if (this.failed || this.cancelled) return;
    this.failed = true;
    this.stop();
    this.release();
    this.callbacks.error(error);
  }
}
