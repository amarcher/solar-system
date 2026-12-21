import { useEffect, useRef, useState } from 'react';
// Filtered air and liquid noise. No recorded assets, network or microphone.
// Separate uncorrelated sources keep the low air diffuse and the wash local.
export function noise(ctx: AudioContext, frequency: number, duration: number) {
  const source = ctx.createBufferSource();
  const buffer = ctx.createBuffer(1, Math.floor(24000 * duration), 24000);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = 0.62;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  source.connect(filter).connect(gain);
  source.start();
  return { filter, gain };
}
export function layer(ctx: AudioContext, bus: GainNode, frequency: number, duration: number) {
  const { filter, gain } = noise(ctx, frequency, duration);
  const pan = ctx.createStereoPanner();
  gain.connect(pan).connect(bus);
  return (level: number, side: number, cutoff: number) => {
    const now = ctx.currentTime;
    gain.gain.setTargetAtTime(level, now, 0.12);
    pan.pan.setTargetAtTime(side, now, 0.055);
    filter.frequency.setTargetAtTime(cutoff, now, 0.15);
  };
}

type Mix<T extends unknown[]> = (ctx: AudioContext, bus: GainNode) => (...args: T) => void;

function createEnvironment<T extends unknown[]>(ctx: AudioContext, mix: Mix<T>) {
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(ctx.destination);
  let last = -1;
  const paint = mix(ctx, bus);
  const silence = () => {
    bus.gain.cancelScheduledValues(ctx.currentTime);
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.035);
  };
  const hide = () => {
    if (document.hidden) silence();
  };
  document.addEventListener('visibilitychange', hide);
  return {
    update(level: number, ...args: T) {
      const t = ctx.currentTime;
      if (t - last < 1 / 30) return;
      last = t;
      if (!level || document.hidden) {
        silence();
        return;
      }
      paint(...args);
      bus.gain.cancelScheduledValues(t);
      bus.gain.setTargetAtTime(level, t, 0.09);
      // A lost XR frame loop must never leave sound running indefinitely.
      bus.gain.setTargetAtTime(0, t + 0.45, 0.08);
    },
    close() {
      document.removeEventListener('visibilitychange', hide);
      silence();
      setTimeout(() => {
        void ctx.close().catch(() => {});
      }, 180);
    },
  };
}

// On a cold Chrome launch, opening the physical output synchronously can
// block the render thread for 200 ms. Start silent and connect the system
// default asynchronously. Both calls still originate in the visitor's tap.
type RoutableContext = AudioContext & {
  readonly sinkId?: string | { type: 'none' };
  setSinkId(id: string): Promise<void>;
};

function openContext(asyncOutput: boolean): RoutableContext {
  if (asyncOutput && 'setSinkId' in AudioContext.prototype) {
    const options: AudioContextOptions & { sinkId: { type: 'none' } } = { sinkId: { type: 'none' } };
    try {
      return new AudioContext(options) as RoutableContext;
    } catch {
      // Some engines only support the default constructor.
    }
  }
  return new AudioContext() as RoutableContext;
}

async function connectOutput(ctx: RoutableContext, routing: boolean) {
  await Promise.all([ctx.resume(), routing ? ctx.setSinkId('') : undefined]);
}

const presets = [
  { icon: 'soundOff', volume: 0 },
  { icon: 'soundLow', volume: 0.22 },
  { icon: 'soundHigh', volume: 0.48 },
] as const;

// Each visit starts silent. Create the graph only on deliberate activation.
// Voice can always mute, even when the controls are hidden.
export function useEnvironmentSound<T extends unknown[]>(
  name: string | undefined,
  talking: boolean,
  paused: boolean,
  mix: Mix<T>,
  explanation: string,
  visit: unknown = name,
) {
  const [index, setIndex] = useState(0);
  const audio = useRef<ReturnType<typeof createEnvironment<T>> | null>(null);
  const stop = () => {
    audio.current?.close();
    audio.current = null;
  };
  const [last, setLast] = useState(visit);
  if (visit !== last) {
    setLast(visit);
    setIndex(0);
  }
  useEffect(() => {
    if (name) return stop;
  }, [name, visit]);
  const start = (asyncOutput: boolean): boolean => {
    let ctx: RoutableContext | undefined;
    try {
      ctx = openContext(asyncOutput);
      const instance = createEnvironment(ctx, mix);
      audio.current = instance;
      const routing = asyncOutput && typeof ctx.sinkId === 'object' && ctx.sinkId?.type === 'none';
      void connectOutput(ctx, routing).catch(() => {
        // A mute, exit or new visit supersedes any pending output request.
        if (audio.current !== instance) return;
        stop();
        if (!routing || !start(false)) setIndex(0);
      });
      return true;
    } catch {
      audio.current = null;
      void ctx?.close().catch(() => {});
      return false;
    }
  };
  const set = (next: number) => {
    if (!name) return;
    if (!next) stop();
    else if (!audio.current && !start(true)) return;
    setIndex(next);
  };
  const preset = presets[index];
  const label = [`Enable illustrated ${name} sounds`, `Raise ${name} sounds`, `Mute ${name} sounds`][index];
  return {
    label,
    ...preset,
    enabled: index !== 0,
    cycle: () => set((index + 1) % presets.length),
    render(hidden: boolean, ...args: T) {
      audio.current?.update(paused || hidden ? 0 : preset.volume * (talking ? 0.32 : 1), ...args);
    },
    answer(message: string) {
      if (!name) return;
      const q = message
        .toLowerCase()
        .replace(/[.!?]/g, '')
        .trim()
        .replace(/^(?:stella,? |please )/, '');
      const control = /^(mute|turn off|enable|turn on) (?:the )?(?:(\w+) )?sounds?$/.exec(q);
      if (control && (!control[2] || [name.toLowerCase(), 'ambient', 'environmental'].includes(control[2]))) {
        if (control[1] === 'enable' || control[1] === 'turn on')
          return index
            ? name + ' sounds are already enabled.'
            : 'Only the visitor can enable illustrated sounds. Select the speaker' + (name === 'ocean' ? ' in the dive.' : ' under More controls.');
        set(0);
        return name + ' sounds off. Stella’s voice stays on.';
      }
      if (
        /^(?:what am i hearing|what is that sound|are (?:these|those|the) sounds real|is (?:this|that|the) sound real|how do i turn on (?:the )?sound)$/.test(
          q,
        )
      )
        return explanation + ' Use the speaker icon for soft, louder or off.';
    },
  };
}
