import { chatSpeechText } from "./chat-content.js";
import { state } from "./state.js";
import { notify } from "./ui.js";
import { icon } from "./design-kit.js";
import { NativeDictation } from "./native-dictation.js";
export const voice = {
  processing: false,
  opening: false,
  listening: false,
  interim: "",
  speaking: false,
};
let lastRender: (() => void) | undefined;
let capture: NativeDictation | undefined,
  generation = 0;
export function voiceButton() {
  const label = voice.opening
    ? "Annuler l’ouverture du microphone"
    : voice.listening
      ? "Arrêter la dictée"
      : "Dicter une demande";
  return `<button type="button" class="iconbutton voice-button ${voice.listening ? "listening" : ""}" data-action="voice-toggle" aria-label="${label}" aria-pressed="${voice.listening}" ${voice.processing ? "disabled" : ""}>${icon(voice.listening || voice.opening ? "stop" : "mic", 20)}</button>`;
}
export async function toggleVoice(render: () => void) {
  lastRender = render;
  if (voice.processing) return;
  if (voice.opening) {
    stopVoice();
    render();
    return;
  }
  if (capture && voice.listening) {
    voice.listening = false;
    voice.processing = true;
    render();
    await capture.stop();
    return;
  }
  const ticket = ++generation,
    session = state.session,
    base = state.draft;
  const active = () => ticket === generation && state.session === session;
  voice.opening = true;
  render();
  const current = new NativeDictation({
    ready() {
      if (!active()) {
        current.cancel();
        return;
      }
      voice.opening = false;
      voice.listening = true;
      voice.speaking = false;
      voice.interim = "Codex · 30 s maximum";
      render();
    },
    text(text) {
      if (!active()) return;
      state.draft = (base + (base && text ? " " : "") + text).slice(0, 40000);
      sessionStorage.setItem("nora-draft", state.draft);
      if (session) sessionStorage.setItem("nora-draft:" + session, state.draft);
      const input = document.querySelector<HTMLTextAreaElement>("#prompt");
      if (input) {
        input.value = state.draft;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
    },
    done() {
      if (!active()) return;
      capture = undefined;
      voice.opening = false;
      voice.listening = false;
      voice.processing = false;
      voice.interim = "";
      render();
      notify(
        state.draft === base
          ? "Aucune parole reçue. Réessaie près du microphone."
          : "Dictée Codex ajoutée au brouillon.",
      );
    },
    error(message) {
      if (!active()) return;
      capture = undefined;
      voice.opening = false;
      voice.listening = false;
      voice.processing = false;
      voice.interim = "";
      render();
      notify(message);
    },
  });
  capture = current;
  await current.start();
}
export function stopVoice() {
  generation++;
  capture?.cancel();
  capture = undefined;
  window.speechSynthesis?.cancel();
  voice.processing = false;
  voice.opening = false;
  voice.listening = false;
  voice.speaking = false;
  voice.interim = "";
}
window.addEventListener("pagehide", stopVoice);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopVoice();
  lastRender?.();
});
export function readMessage(id: string, render: () => void) {
  if (voice.listening || voice.opening || voice.processing) {
    stopVoice();
    render();
  }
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
  const readable = chatSpeechText(text);
  if (!readable) {
    notify("Ce message ne contient pas de texte à lire.");
    return;
  }
  const utterance = new SpeechSynthesisUtterance(readable);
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
