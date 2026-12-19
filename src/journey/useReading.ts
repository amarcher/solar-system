import { useEffect, useRef, useState } from 'react';

// Only offer an installed voice. Never open the mic or request a network
// narrator for someone who chose the self-guided route.
export function useReading(line?: string) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice>();
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!line || !synth) return;
    const pick = () => setVoice(synth.getVoices().find((v) => v.localService && /^en\b/i.test(v.lang)));
    pick();
    synth.addEventListener('voiceschanged', pick);
    const stop = () => {
      if (current.current) {
        synth.cancel();
        current.current = null;
      }
    };
    document.addEventListener('visibilitychange', stop);
    return () => {
      stop();
      synth.removeEventListener('voiceschanged', pick);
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
