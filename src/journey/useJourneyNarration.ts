import { useCallback, useEffect, useState } from 'react';
import { useLocalVoice } from './useReading';
import type { Journey } from './useJourney';

// The speaker belongs to this journey, above the dialogs and the floating
// notes. Its opt-in never travels with a shared link or starts a microphone.
export function useJourneyNarration(journey: Journey, interrupted: boolean, session?: XRSession | null) {
  const { active, id, narrative } = journey;
  const [selected, select] = useState<typeof id>();
  const allowed = active && !interrupted;
  const voice = useLocalVoice(allowed);
  const enabled = allowed && selected === id;
  // Require a new gesture after handing the audio to Stella or leaving the route.
  if (selected && (!enabled || !voice)) select(undefined);

  const stop = useCallback(() => select(undefined), []);
  const reading =
    narrative && narrative === journey.stop.line && journey.stop.listen
      ? narrative + ' ' + journey.stop.listen
      : narrative;
  useSpokenCue(enabled, voice, reading, stop, session);

  if (!allowed || !voice) return;
  return {
    enabled,
    label: enabled ? 'Stop journey narration' : 'Narrate journey',
    toggle: () => select(enabled ? undefined : id),
  };
}

export function useSpokenCue(
  enabled: boolean,
  voice: SpeechSynthesisVoice | undefined,
  narrative: string | undefined,
  stop: () => void,
  session?: XRSession | null,
  finished?: () => void,
) {
  useEffect(() => {
    if (!enabled) return;
    const leave = () => {
      if (document.hidden || (session && session.visibilityState !== 'visible')) stop();
    };
    leave();
    document.addEventListener('visibilitychange', leave);
    session?.addEventListener('visibilitychange', leave);
    return () => {
      document.removeEventListener('visibilitychange', leave);
      session?.removeEventListener('visibilitychange', leave);
    };
  }, [enabled, session, stop]);

  // The journey withholds its line while paused, in transit or on a detour.
  // Replacing a line cancels its own pending/playing utterance, never another
  // reader. Ordinary control, camera and clock updates keep the same line.
  useEffect(() => {
    if (!enabled || !voice || !narrative) return;
    const synth = window.speechSynthesis;
    const speech = new SpeechSynthesisUtterance(narrative);
    speech.voice = voice;
    speech.lang = voice.lang;
    let owned = false;
    speech.onend = () => {
      if (owned) finished?.();
      owned = false;
    };
    speech.onerror = () => {
      if (owned) stop();
      owned = false;
    };
    // Let a quick skip cancel the previous cue before it starts.
    const timer = window.setTimeout(() => {
      if (
        document.hidden ||
        (session && session.visibilityState !== 'visible') ||
        synth.speaking ||
        synth.pending
      ) {
        stop();
        return;
      }
      owned = true;
      synth.speak(speech);
    }, 240);
    return () => {
      clearTimeout(timer);
      speech.onend = speech.onerror = null;
      if (owned) synth.cancel();
    };
  }, [enabled, narrative, session, voice, stop, finished]);
}
