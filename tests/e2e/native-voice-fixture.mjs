export async function nativeVoiceFixture(context) {
  await context.addInitScript(() => {
    window.nativeVoicePeers = [];
    window.RTCPeerConnection = class {
      constructor() {
        window.nativeVoicePeers.push(this);
      }
      connectionState = "new";
      localDescription = null;
      createDataChannel() {
        const channel = {
          readyState: "connecting",
          onopen: null,
          onclose: null,
          onmessage: null,
          send(raw) {
            if (JSON.parse(raw).type !== "session.close")
              throw Error("No unsupported Live update may be sent");
          },
          close() {
            this.readyState = "closed";
            this.onclose?.();
          },
        };
        this.channel = channel;
        return channel;
      }
      addTransceiver() {
        return {
          sender: {
            replaceTrack: async () => {
              const channel = this.channel;
              setTimeout(() => {
                if (channel.readyState === "closed") return;
                channel.onmessage?.({
                  data: JSON.stringify({
                    type: "input_transcript.added",
                    item: { text: " Voici ma demande dictée." },
                  }),
                });
                channel.onmessage?.({
                  data: JSON.stringify({
                    type: "turn.done",
                    turn: {
                      id: "qa-turn",
                      role: "user",
                      transcript: " Voici ma demande dictée. ",
                    },
                  }),
                });
              }, 100);
            },
          },
        };
      }
      async createOffer() {
        return { type: "offer", sdp: "v=0\r\nQA native offer" };
      }
      async setLocalDescription(value) {
        this.localDescription = value;
      }
      async setRemoteDescription() {
        this.connectionState = "connected";
        this.channel.readyState = "open";
        this.channel.onopen?.();
        queueMicrotask(() =>
          this.channel.onmessage?.({
            data: JSON.stringify({ type: "session.started", session: {} }),
          }),
        );
      }
      close() {
        this.connectionState = "closed";
        this.channel?.close();
      }
    };
  });
}
