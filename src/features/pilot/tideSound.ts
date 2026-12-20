import type { ResonanceClock } from './alignment';
import { useEnvironmentSound } from './environmentSound';
import { beats, type ResonantMoon } from './resonance';

export const tideMusic =
  'Illustrated music. Io is the high note, Europa the middle and Ganymede the low note. Each gets louder as its shape stretches. Compare timing only. Circular orbits give a steady chord. These are composed tones, not recordings or heat measurements.';
export const tideHint = 'Choose the speaker under More controls to hear the illustrated tidal rhythm.';

export function tideLevel(id: ResonantMoon, stretch: number) {
  // Undo the independent visual exaggeration and the permanent bulge floor.
  const amount = ((stretch - 1) / beats[id].bulge - 0.1) / 0.9;
  return 0.012 + 0.18 * Math.min(1, Math.max(0, amount)) ** 2;
}

function score(ctx: AudioContext, bus: GainNode) {
  function voice(id: ResonantMoon, hz: number, side: number) {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const pan = ctx.createStereoPanner();
    pan.pan.value = side;
    gain.connect(pan).connect(bus);
    for (const [multiple, amplitude] of [
      [1, 1],
      [2, 0.16],
      [3, 0.045],
    ]) {
      const wave = ctx.createOscillator();
      wave.frequency.value = hz * multiple;
      const partial = ctx.createGain();
      partial.gain.value = amplitude;
      wave.connect(partial).connect(gain);
      wave.start();
    }
    return (figures: ResonanceClock['figures']) =>
      gain.gain.setTargetAtTime(tideLevel(id, figures[id].stretch), ctx.currentTime, 0.05);
  }
  // A fixed G major chord. Only the rendered deformation drives dynamics.
  const voices = [voice('io', 490, -0.55), voice('europa', 294, 0), voice('ganymede', 196, 0.55)];
  return (figures: ResonanceClock['figures']) => {
    for (const play of voices) play(figures);
  };
}

export function useTideSound(active: boolean, talking: boolean, paused: boolean) {
  const sound = useEnvironmentSound(active ? 'tide' : undefined, talking, paused, score, tideMusic);
  return {
    ...sound,
    answer(question: string) {
      if (!active) return;
      const q = question
        .toLowerCase()
        .replace(/[.!?]/g, '')
        .trim()
        .replace(/^(?:stella,? |please )/, '');
      if (/^(mute|stop|turn off) (the )?(tide )?music$/.test(q)) return sound.answer('Mute tide sounds');
      if (/^(?:let me hear the moons|(?:play|enable|turn on) (?:the )?(?:tide )?music)$/.test(q))
        return sound.answer('Enable tide sounds');
      if (/^(?:which note is (?:io|europa|ganymede)|what do the notes mean)$/.test(q))
        return tideMusic + (sound.enabled ? '' : ' ' + tideHint);
      return sound.answer(question);
    },
  };
}
