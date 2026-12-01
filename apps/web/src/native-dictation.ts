import { request, profileHeaders } from "./api.js";
/** Native Codex AVAS/Frameless Bidi. Audio goes browser -> Codex over WebRTC. */
export class NativeDictation {
  private readonly id = crypto.randomUUID();
  private readonly headers = {
    "Content-Type": "application/json",
    ...profileHeaders(),
  };
  private peer: RTCPeerConnection | undefined;
  private channel: RTCDataChannel | undefined;
  private stream: MediaStream | undefined;
  private closed = false;
  private finishing = false;
  private configurationTimer: ReturnType<typeof setTimeout> | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private heartbeat: ReturnType<typeof setInterval> | undefined;
  private pinging = false;
  private partial = "";
  private completed: string[] = [];
  private turns = new Set<string>();
  constructor(
    private readonly callbacks: {
      ready(): void;
      text(text: string): void;
      done(): void;
      error(message: string): void;
    },
  ) {}
  async start() {
    try {
      if (
        !window.isSecureContext ||
        !navigator.mediaDevices ||
        typeof RTCPeerConnection === "undefined"
      )
        throw Error(
          "Ce navigateur ne permet pas la voix Codex. Une connexion HTTPS et un microphone sont nécessaires.",
        );
      window.speechSynthesis?.cancel();
      const status = await request<{ available: boolean }>(
        "/voice/native/status",
      );
      if (this.closed) return;
      if (!status.available)
        throw Error(
          "La voix Codex nécessite une connexion ChatGPT disponible dans Fournisseurs.",
        );
      const peer = new RTCPeerConnection();
      this.peer = peer;
      const sender = peer.addTransceiver("audio", {
        direction: "sendrecv",
      }).sender;
      const channel = peer.createDataChannel("oai-events");
      this.channel = channel;
      let configured = () => {},
        rejectConfiguration = (_: Error) => {};
      const configuration = new Promise<void>((resolve, reject) => {
        configured = resolve;
        rejectConfiguration = reject;
      });
      // Install a rejection observer before the HTTP negotiation can fail.
      void configuration.catch(() => {});
      const deadline = (this.configurationTimer = setTimeout(
        () => rejectConfiguration(Error("La connexion vocale Codex a expiré.")),
        20000,
      ));
      channel.onmessage = ({ data }) => {
        if (this.closed || typeof data !== "string" || data.length > 100000)
          return;
        try {
          const event = JSON.parse(data) as {
            type?: string;
            item?: { text?: unknown };
            turn?: { id?: string; role?: string; transcript?: unknown };
          };
          if (event.type === "session.started") {
            clearTimeout(deadline);
            configured();
          } else if (event.type === "error") {
            const message =
              "La dictée Codex s’est interrompue. Le texte reçu est conservé.";
            rejectConfiguration(Error(message));
            this.fail(message);
          } else if (
            event.type === "input_transcript.added" &&
            typeof event.item?.text === "string"
          ) {
            this.partial = (this.partial + event.item.text).slice(0, 12000);
            this.emit();
          } else if (
            event.type === "turn.done" &&
            event.turn?.role === "user" &&
            typeof event.turn.transcript === "string"
          ) {
            if (event.turn.id && this.turns.has(event.turn.id)) return;
            if (event.turn.id) this.turns.add(event.turn.id);
            this.completed.push(event.turn.transcript.slice(0, 12000));
            this.partial = "";
            this.emit();
          }
        } catch {}
      };
      channel.onclose = () => {
        clearTimeout(deadline);
        rejectConfiguration(Error("Connexion vocale interrompue."));
        if (!this.finishing && !this.closed)
          this.fail(
            "La connexion vocale s’est fermée. Le texte reçu est conservé.",
          );
      };
      peer.onconnectionstatechange = () => {
        if (
          ["failed", "disconnected"].includes(peer.connectionState) &&
          !this.closed &&
          !this.finishing
        )
          this.fail(
            "Connexion vocale interrompue. Le texte reçu est conservé.",
          );
      };
      await peer.setLocalDescription(await peer.createOffer());
      if (this.closed) {
        clearTimeout(deadline);
        return;
      }
      const result = await request<{ sdp: string }>(
        "/voice/native/offer",
        "POST",
        { id: this.id, sdp: peer.localDescription!.sdp },
      );
      if (this.closed) {
        clearTimeout(deadline);
        return;
      }
      await peer.setRemoteDescription({ type: "answer", sdp: result.sdp });
      try {
        await configuration;
      } finally {
        clearTimeout(deadline);
      }
      if (this.closed) return;
      // Ask for the microphone only after Codex confirms the native voice session.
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
      if (this.closed) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      await sender.replaceTrack(stream.getAudioTracks()[0]!);
      if (this.closed) return;
      this.heartbeat = setInterval(() => {
        if (this.pinging || this.closed || this.finishing) return;
        this.pinging = true;
        const aborter = new AbortController(),
          pingTimeout = setTimeout(() => aborter.abort(), 5000);
        void fetch("/ui/voice/native/ping", {
          method: "POST",
          headers: this.headers,
          credentials: "same-origin",
          body: JSON.stringify({ id: this.id }),
          signal: aborter.signal,
        })
          .then(async (response) => {
            if (!response.ok || !(await response.json()).active) throw Error();
          })
          .catch(() => {
            if (!this.closed && !this.finishing)
              this.fail(
                "La connexion vocale s’est interrompue. Le texte reçu est conservé.",
              );
          })
          .finally(() => {
            clearTimeout(pingTimeout);
            this.pinging = false;
          });
      }, 2000);
      this.callbacks.ready();
      this.timer = setTimeout(() => {
        void this.stop();
      }, 30000);
    } catch (error) {
      if (!this.closed)
        this.fail(
          (error as Error).name === "NotAllowedError"
            ? "Microphone refusé. Autorise le micro dans les réglages du navigateur."
            : (error as Error).message,
        );
    }
  }
  private emit() {
    this.callbacks.text(
      [...this.completed, this.partial]
        .map((text) => text.trim())
        .filter(Boolean)
        .join(" ")
        .slice(0, 40000),
    );
  }
  async stop() {
    if (this.closed || this.finishing) return;
    this.finishing = true;
    clearTimeout(this.timer);
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = undefined;
    // Let native ASR flush the last syllables before closing the data channel.
    await new Promise((resolve) => setTimeout(resolve, 1500));
    if (this.closed) return;
    this.cancel();
    this.callbacks.done();
  }
  cancel() {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.heartbeat);
    if (this.channel?.readyState === "open") {
      try {
        this.channel.send(JSON.stringify({ type: "session.close" }));
      } catch {}
    }
    clearTimeout(this.configurationTimer);
    clearTimeout(this.timer);
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = undefined;
    this.channel?.close();
    this.peer?.close();
    void fetch("/ui/voice/native/stop", {
      method: "POST",
      headers: this.headers,
      credentials: "same-origin",
      body: JSON.stringify({ id: this.id }),
      keepalive: true,
    }).catch(() => {});
  }
  private fail(message: string) {
    if (this.closed) return;
    this.cancel();
    this.callbacks.error(message);
  }
}
