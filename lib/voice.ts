"use client";

import { useRef, useState, useSyncExternalStore } from "react";

const LANG = "en-IN";

// The Web Speech API isn't in TypeScript's DOM types yet; this is the part we use.
type Recognition = {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
};
type SpeechWindow = { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

const recognitionClass = () => {
  const w = window as unknown as SpeechWindow;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
const neverChanges = () => () => {};

/** Listens once and passes on what was heard. `supported` is false on the server and in browsers without speech input. */
export function useSpeechInput(onHeard: (text: string) => void, onProblem: (message: string) => void) {
  const supported = useSyncExternalStore(neverChanges, () => recognitionClass() !== undefined, () => false);
  const [listening, setListening] = useState(false);
  const current = useRef<Recognition | null>(null);

  function start() {
    const Recognizer = recognitionClass();
    if (!Recognizer || listening) return;
    const r = new Recognizer();
    r.lang = LANG;
    r.interimResults = false;
    r.onresult = (e) => {
      const text = e.results[0]?.[0]?.transcript.trim();
      if (text) onHeard(text);
    };
    r.onerror = (e) => {
      if (e.error === "aborted") return;
      onProblem(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "The microphone is blocked. Allow it in your browser, or type instead."
          : "Didn't catch that. Try again, or type instead.",
      );
    };
    r.onend = () => setListening(false);
    current.current = r;
    setListening(true);
    r.start();
  }

  return { supported, listening, start, stop: () => current.current?.stop() };
}

/** Reads text aloud in Indian English. Does nothing where speech output isn't available. */
export function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = LANG;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}
