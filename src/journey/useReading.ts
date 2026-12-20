import { useEffect, useRef, useState } from 'react';

// Only offer an installed voice. Never open the mic or request a network
// narrator for someone who chose the self-guided route.
export function useLocalVoice(enabled: boolean) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice>();
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!enabled || !synth || !window.SpeechSynthesisUtterance) return;
    const pick = () => {
      const local = synth.getVoices().filter((v) => v.localService && /^en\b/i.test(v.lang));
      setVoice(local.find((v) => v.default) ?? local.find((v) => v.lang === navigator.language) ?? local[0]);
    };
    pick();
    synth.addEventListener('voiceschanged', pick);
    return () => synth.removeEventListener('voiceschanged', pick);
  }, [enabled]);
  return enabled ? voice : undefined;
}

export function useReading(line?: string) {
  const voice = useLocalVoice(!!line);
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!line || !synth) return;
    const stop = () => {
      if (current.current) {
        synth.cancel();
        current.current = null;
      }
    };
    document.addEventListener('visibilitychange', stop);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', stop);
    };
  }, [line]);
  if (!line || !voice) return;
  return () => {
    const synth = window.speechSynthesis;
    if (current.current) {
      synth.cancel();
      current.current = null;
      return;
    }
    if (synth.speaking || synth.pending) return;
    const utterance = new SpeechSynthesisUtterance(line);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    current.current = utterance;
    utterance.onend = utterance.onerror = () => {
      if (current.current === utterance) current.current = null;
    };
    synth.speak(utterance);
  };
}
