import { route } from "./router.js";
import { request } from "./api.js";
import { state } from "./state.js";
import { notify } from "./ui.js";
import { icon } from "./design-kit.js";
import { MicrophoneCapture } from "./voice-capture.js";
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((e: {
        resultIndex: number;
        results: {
          length: number;
          [index: number]: {
            isFinal: boolean;
            [index: number]: { transcript: string };
          };
        };
      }) => void)
    | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
const Speech =
  (
    window as unknown as {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    }
  ).SpeechRecognition ??
  (window as unknown as { webkitSpeechRecognition?: new () => Recognition })
    .webkitSpeechRecognition;
export const voice = {
  processing: false,
  opening: false,
  listening: false,
  interim: "",
  speaking: false,
};
let recognition: Recognition | undefined, activeSession: string | undefined;
export function voiceButton() {
  return `<button type="button" class="iconbutton voice-button ${voice.listening ? "listening" : ""}" data-action="voice-toggle" aria-label="${voice.listening ? "Arrêter la dictée" : "Dicter une demande"}" aria-pressed="${voice.listening}" ${voice.processing || voice.opening ? "disabled" : ""}>${icon(voice.listening ? "stop" : "mic", 20)}</button>`;
}
let capture: MicrophoneCapture | undefined,
  recordGeneration = 0;
async function recordVoice(render: () => void, generation: number) {
  const session = state.session;
  const active = () =>
    generation === recordGeneration && state.session === session;
  const current = new MicrophoneCapture({
    ready() {
      if (!active()) {
        current.cancel();
        return;
      }
      voice.listening = true;
      voice.speaking = false;
      voice.interim = "30 s maximum";
      render();
    },
    limit() {
      if (active())
        notify("Limite de 30 secondes atteinte. Transcription en cours…");
    },
    error(error) {
      if (!active()) return;
      capture = undefined;
      voice.listening = false;
      notify(
        error.name === "NotAllowedError"
          ? "Microphone refusé. Autorise le micro dans les réglages du navigateur."
          : error.message,
      );
      render();
    },
    audio(blob) {
      if (!active()) return;
      capture = undefined;
      voice.listening = false;
      voice.processing = true;
      render();
      void (async () => {
        const buffer = new Uint8Array(await blob.arrayBuffer());
        if (!active()) return;
        let binary = "";
        for (const byte of buffer) binary += String.fromCharCode(byte);
        const result = await request<{ text: string }>(
          "/voice/transcribe",
          "POST",
          {
            audio: btoa(binary),
            mime: blob.type.split(";")[0],
          },
        );
        if (!active()) return;
        state.draft += (state.draft ? " " : "") + result.text;
        sessionStorage.setItem("nora-draft", state.draft);
        if (session)
          sessionStorage.setItem("nora-draft:" + session, state.draft);
        const input = document.querySelector<HTMLTextAreaElement>("#prompt");
        if (input) {
          input.value = state.draft;
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }
        notify(
          "Dictée ajoutée au brouillon. Tu peux la corriger puis l’envoyer.",
        );
      })()
        .catch((e) => {
          if (active()) notify((e as Error).message);
        })
        .finally(() => {
          if (active()) {
            voice.processing = false;
            render();
          }
        });
    },
  });
  capture = current;
  await current.start();
}
export async function toggleVoice(render: () => void) {
  if (voice.processing || voice.opening) return;
  if (capture && voice.listening) {
    capture.stop();
    return;
  }
  if (
    !voice.listening &&
    navigator.mediaDevices &&
    typeof MediaRecorder !== "undefined"
  ) {
    const generation = ++recordGeneration;
    voice.opening = true;
    render();
    try {
      const service = await request<{ available: boolean }>(
        "/voice/status",
      ).catch(() => ({ available: false }));
      if (
        generation !== recordGeneration ||
        !["S021", "S122"].includes(route().id)
      )
        return;
      if (service.available) {
        await recordVoice(render, generation);
        return;
      }
    } finally {
      if (generation === recordGeneration) {
        voice.opening = false;
        render();
      }
    }
  }

  if (voice.listening) {
    recognition?.stop();
    return;
  }
  if (!Speech) {
    notify(
      "La dictée web n’est pas disponible dans ce navigateur. Utilise le micro du clavier Android pour dicter à Nora.",
    );
    document.querySelector<HTMLTextAreaElement>("#prompt")?.focus();
    return;
  }
  if (!window.isSecureContext) {
    notify("Le microphone nécessite une connexion HTTPS.");
    return;
  }
  const current = new Speech();
  recognition = current;
  activeSession = state.session;
  current.lang = "fr-FR";
  current.continuous = true;
  current.interimResults = true;
  current.onresult = (e) => {
    let final = "",
      interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const result = e.results[i]!;
      if (result.isFinal) final += result[0]!.transcript;
      else interim += result[0]!.transcript;
    }
    if (state.session !== activeSession) {
      current.abort();
      return;
    }
    if (final) {
      state.draft +=
        (state.draft && !state.draft.endsWith(" ") ? " " : "") + final;
      sessionStorage.setItem("nora-draft", state.draft);
      if (state.session)
        sessionStorage.setItem("nora-draft:" + state.session, state.draft);
      const input = document.querySelector<HTMLTextAreaElement>("#prompt");
      if (input) input.value = state.draft;
    }
    voice.interim = interim;
    render();
  };
  current.onerror = (e) => {
    const errors: Record<string, string> = {
      "not-allowed":
        "Microphone refusé. Autorise le micro dans les réglages du navigateur.",
      "service-not-allowed":
        "Ce navigateur ne donne pas accès à la reconnaissance vocale. Utilise le micro de ton clavier.",
      "audio-capture": "Aucun microphone disponible.",
      network:
        "Le service de dictée n’est pas joignable. Utilise le micro du clavier.",
      "no-speech": "Aucune parole détectée. Réessaie.",
    };
    notify(
      errors[e.error] ?? "La dictée s’est interrompue. Le texte est conservé.",
    );
  };
  current.onend = () => {
    voice.listening = false;
    voice.interim = "";
    recognition = undefined;
    render();
  };
  try {
    window.speechSynthesis?.cancel();
    current.start();
    voice.listening = true;
    render();
    notify(
      "Micro ouvert. La dictée est ajoutée au brouillon, sans envoi automatique.",
    );
  } catch {
    voice.listening = false;
    notify("Impossible d’ouvrir le microphone. Le clavier reste disponible.");
  }
}
export function stopVoice() {
  recordGeneration++;
  capture?.cancel();
  capture = undefined;
  voice.processing = false;
  voice.opening = false;
  recognition?.abort();
  window.speechSynthesis?.cancel();
  voice.listening = false;
  voice.speaking = false;
  voice.interim = "";
}
export function readMessage(id: string, render: () => void) {
  if (!("speechSynthesis" in window)) {
    notify("La lecture vocale n’est pas disponible dans ce navigateur.");
    return;
  }
  if (voice.speaking) {
    window.speechSynthesis.cancel();
    voice.speaking = false;
    render();
    return;
  }
  const text = state.missions.find((m) => m.id === id)?.result;
  if (!text) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "fr-FR";
  utterance.onend = () => {
    voice.speaking = false;
    render();
  };
  utterance.onerror = () => {
    voice.speaking = false;
    render();
  };
  voice.speaking = true;
  window.speechSynthesis.speak(utterance);
  render();
}
