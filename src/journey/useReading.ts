import { useEffect, useState } from 'react';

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
