import { route } from "./router.js";
import { request } from "./api.js";
import { state } from "./state.js";
import { notify } from "./ui.js";
import { icon } from "./design-kit.js";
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
let recorder: MediaRecorder | undefined,
  stream: MediaStream | undefined,
  recordTimer: ReturnType<typeof setTimeout> | undefined,
  recordGeneration = 0;
async function recordVoice(render: () => void) {
  const generation = ++recordGeneration;
  const session = state.session;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
      video: false,
    });
    if (generation !== recordGeneration) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    const mime = [
      "audio/webm;codecs=opus",
      "audio/ogg;codecs=opus",
      "audio/mp4",
    ].find((t) => MediaRecorder.isTypeSupported(t));
    if (!mime)
      throw Error("Format microphone non pris en charge par ce navigateur.");
    const chunks: BlobPart[] = [];
    let bytes = 0,
      tooLarge = false;
    const current = new MediaRecorder(stream, {
      mimeType: mime,
      audioBitsPerSecond: 24000,
    });
    recorder = current;
    current.ondataavailable = (e) => {
      bytes += e.data.size;
      if (bytes > 500000) {
        tooLarge = true;
        if (current.state !== "inactive") current.stop();
      } else if (e.data.size) chunks.push(e.data);
    };
    current.onerror = () => {
      notify("L’enregistrement s’est interrompu. Réessaie.");
    };
    current.onstop = () => {
      clearTimeout(recordTimer);
      stream?.getTracks().forEach((t) => t.stop());
      recorder = undefined;
      stream = undefined;
      voice.listening = false;
      if (generation !== recordGeneration) {
        render();
        return;
      }
      if (tooLarge) {
        notify(
          "Enregistrement trop volumineux. Réessaie avec une phrase plus courte.",
        );
        render();
        return;
      }
      voice.processing = true;
      render();
      void (async () => {
        const buffer = new Uint8Array(
          await new Blob(chunks, { type: mime }).arrayBuffer(),
        );
        let binary = "";
        for (const byte of buffer) binary += String.fromCharCode(byte);
        const result = await request<{ text: string }>(
          "/voice/transcribe",
          "POST",
          { audio: btoa(binary), mime: mime.split(";")[0] },
        );
        if (generation !== recordGeneration || state.session !== session)
          return;
        state.draft += (state.draft ? " " : "") + result.text;
        sessionStorage.setItem("nora-draft", state.draft);
        if (session)
          sessionStorage.setItem("nora-draft:" + session, state.draft);
        const input = document.querySelector<HTMLTextAreaElement>("#prompt");
        if (input) input.value = state.draft;
        notify(
          "Dictée ajoutée au brouillon. Tu peux la corriger puis l’envoyer.",
        );
      })()
        .catch((e) => {
          if (generation === recordGeneration) notify((e as Error).message);
        })
        .finally(() => {
          if (generation === recordGeneration) {
            voice.processing = false;
            render();
          }
        });
    };
    current.start(1000);
    voice.listening = true;
    voice.interim = "";
    render();
    recordTimer = setTimeout(() => {
      if (current.state !== "inactive") current.stop();
    }, 30000);
  } catch (e) {
    stream?.getTracks().forEach((t) => t.stop());
    stream = undefined;
    voice.listening = false;
    notify(
      (e as Error).name === "NotAllowedError"
        ? "Microphone refusé. Autorise le micro dans les réglages du navigateur."
        : (e as Error).message,
    );
    render();
  }
}
export async function toggleVoice(render: () => void) {
  if (voice.processing || voice.opening) return;
  if (recorder?.state === "recording") {
    recorder.stop();
    return;
  }
  if (
    !voice.listening &&
    navigator.mediaDevices &&
    typeof MediaRecorder !== "undefined"
  ) {
    const generation = recordGeneration;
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
        await recordVoice(render);
        return;
      }
    } finally {
      voice.opening = false;
      render();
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
  clearTimeout(recordTimer);
  if (recorder && recorder.state !== "inactive") recorder.stop();
  stream?.getTracks().forEach((t) => t.stop());
  stream = undefined;
  recorder = undefined;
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
