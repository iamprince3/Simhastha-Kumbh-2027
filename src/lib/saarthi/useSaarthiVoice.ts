"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AppLocale } from "@/lib/i18n/routing";

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechCtor = new () => BrowserSpeechRecognition;

const LOCALE_SPEECH_LANG: Record<AppLocale, string> = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
};

function getSpeechRecognitionCtor(): SpeechCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function useSaarthiVoice(locale: AppLocale) {
  const [sttSupported, setSttSupported] = useState(false);
  const [ttsSupported, setTtsSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setSttSupported(getSpeechRecognitionCtor() !== null);
      setTtsSupported(
        typeof window !== "undefined" &&
          "speechSynthesis" in window &&
          typeof SpeechSynthesisUtterance !== "undefined"
      );
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setIsSpeaking(false);
  }, []);

  const startListening = useCallback(
    (onTranscript: (text: string) => void) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setSpeechError("unsupported");
        return;
      }

      stopSpeaking();
      stopListening();
      setSpeechError(null);

      try {
        const rec = new Ctor();
        rec.lang = LOCALE_SPEECH_LANG[locale];
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        rec.continuous = false;

        rec.onresult = (event) => {
          const text = event.results?.[0]?.[0]?.transcript?.trim() ?? "";
          setIsListening(false);
          recognitionRef.current = null;
          if (text) {
            onTranscript(text);
          }
        };

        rec.onerror = (event) => {
          setSpeechError(event.error || "mic-error");
          setIsListening(false);
          recognitionRef.current = null;
        };

        rec.onend = () => {
          setIsListening(false);
          recognitionRef.current = null;
        };

        recognitionRef.current = rec;
        setIsListening(true);
        rec.start();
      } catch {
        setSpeechError("mic-error");
        setIsListening(false);
      }
    },
    [locale, stopListening, stopSpeaking]
  );

  const speak = useCallback(
    (text: string) => {
      if (
        typeof window === "undefined" ||
        !("speechSynthesis" in window) ||
        typeof SpeechSynthesisUtterance === "undefined"
      ) {
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = LOCALE_SPEECH_LANG[locale];
        utterance.rate = 0.98;
        utterance.pitch = 1.0;

        const voices = window.speechSynthesis.getVoices();
        const targetPrefix = locale;
        const preferred =
          voices.find((v) => v.lang.toLowerCase() === LOCALE_SPEECH_LANG[locale].toLowerCase()) ??
          voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));
        if (preferred) {
          utterance.voice = preferred;
        }

        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);

        window.speechSynthesis.speak(utterance);
      } catch {
        setIsSpeaking(false);
      }
    },
    [locale]
  );

  useEffect(() => {
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, [stopListening, stopSpeaking]);

  return {
    sttSupported,
    ttsSupported,
    isListening,
    isSpeaking,
    speechError,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  };
}
