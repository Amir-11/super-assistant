import { useCallback, useEffect, useRef, useState } from "react";
import { SPEECH_LOCALE, pickVoiceIndex, stripForSpeech, type Lang } from "@/lib/navigator/config";

type RecognitionResultEvent = {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
};
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionCtor = new () => Recognition;

function getRecognitionCtor(): RecognitionCtor | undefined {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

/** Read-aloud through the browser's speech synthesis. */
export function useSpeaker() {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    setSupported("speechSynthesis" in window);
    // Voices load in the background; asking early means the best one is ready for the first reply.
    if ("speechSynthesis" in window) window.speechSynthesis.getVoices();
    return () => {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  const stop = useCallback(() => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeakingId(null);
  }, []);

  const speak = useCallback((id: string, text: string, lang: Lang) => {
    if (!("speechSynthesis" in window)) return;
    const clean = stripForSpeech(text);
    if (!clean) return;
    // Marked as speaking right away so a voice conversation never listens over its own reply.
    setSpeakingId(id);
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = SPEECH_LOCALE[lang];
    const voices = synth.getVoices();
    const voice = voices[pickVoiceIndex(voices, lang)];
    if (voice) utterance.voice = voice;
    utterance.rate = 1.03;
    utterance.pitch = 1.05;
    utterance.onstart = () => setSpeakingId(id);
    const clear = () => setSpeakingId((current) => (current === id ? null : current));
    utterance.onend = clear;
    utterance.onerror = clear;
    synth.speak(utterance);
  }, []);

  return { speak, stop, speakingId, supported };
}

/** Microphone dictation through the browser's speech recognition. */
export function useDictation(handlers: { onText: (text: string) => void; onFinal: (text: string) => void; onSilence?: () => void }) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recRef = useRef<Recognition | null>(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    setSupported(getRecognitionCtor() !== undefined);
    return () => recRef.current?.abort();
  }, []);

  const stop = useCallback(() => recRef.current?.stop(), []);

  const start = useCallback((lang: Lang) => {
    const Ctor = getRecognitionCtor();
    if (!Ctor || recRef.current) return;
    const rec = new Ctor();
    rec.lang = SPEECH_LOCALE[lang];
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = "";
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i];
        if (!result) continue;
        if (result.isFinal) finalText += result[0].transcript;
        else interim += result[0].transcript;
      }
      handlersRef.current.onText(`${finalText}${interim}`.trim());
    };
    rec.onerror = () => {
      finalText = "";
    };
    rec.onend = () => {
      recRef.current = null;
      setListening(false);
      if (finalText.trim()) handlersRef.current.onFinal(finalText.trim());
      else handlersRef.current.onSilence?.();
    };
    recRef.current = rec;
    setListening(true);
    rec.start();
  }, []);

  return { supported, listening, start, stop };
}
