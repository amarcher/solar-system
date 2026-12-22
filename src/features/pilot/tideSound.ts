import type { Camera } from 'three';
import type { ResonanceClock } from './alignment';
import { useEnvironmentSound } from './environmentSound';
import { beats, type ResonantMoon } from './resonance';

export const tideMusic =
  'Illustrated music. Io is the high note, Europa the middle and Ganymede the low note. Listen in stereo to follow each moon from side to side. Each gets louder as its shape stretches. Compare timing only. Circular orbits give a steady chord. These are composed tones, not recordings or heat measurements.';
export const tideHint = 'Choose the speaker under More controls to hear the illustrated tidal rhythm.';

export function tideLevel(id: ResonantMoon, stretch: number) {
  // Undo the independent visual exaggeration and the permanent bulge floor.
  const amount = ((stretch - 1) / beats[id].bulge - 0.1) / 0.9;
  return 0.012 + 0.18 * Math.min(1, Math.max(0, amount)) ** 2;
}

export function tideScore(ctx: BaseAudioContext, bus: GainNode) {
  function voice(id: ResonantMoon, hz: number) {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const pan = ctx.createStereoPanner();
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
    return (
      clock: ResonanceClock,
      camera: Camera,
      width: number,
      eyes: readonly Camera[] | undefined,
      now: number,
    ) => {
      gain.gain.setTargetAtTime(tideLevel(id, clock.figures[id].stretch), now, 0.05);
      pan.pan.setTargetAtTime(clock.stereo.pan(id, camera, width, eyes), now, 0.035);
    };
  }
  // A fixed G major chord. Only the rendered deformation drives dynamics.
  const voices = [voice('io', 490), voice('europa', 294), voice('ganymede', 196)];
  return (
    clock: ResonanceClock,
    camera: Camera,
    width: number,
    eyes?: readonly Camera[],
    now = ctx.currentTime,
  ) => {
    for (const play of voices) play(clock, camera, width, eyes, now);
  };
}

export function useTideSound(active: boolean, talking: boolean, paused: boolean) {
  const sound = useEnvironmentSound(active ? 'tide' : undefined, talking, paused, tideScore, tideMusic);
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
