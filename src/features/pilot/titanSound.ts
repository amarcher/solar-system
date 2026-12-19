import { useEffect, useRef, useState } from 'react';
import { swells, titanFloor } from './titan';

// An artist's interpretation. The three long components also drive wash()
// in TitanLandscape. A crest and a softer retreat excite the gravel bank.
export function wash(x: number, z: number, seconds: number) {
  let height = 0, rise = 0;
  for (let i = 0; i < 3; i++) {
    const w = swells[i];
    const phase = x*w.x + z*w.z - seconds*w.omega + w.phase;
    height += w.amplitude * Math.sin(phase);
    rise -= w.amplitude * w.omega * Math.cos(phase);
  }
  return .09 + Math.max(0, height + .11) * (1.3 + 6 * Math.max(0, rise)) + Math.max(0, -rise) * .55;
}

// Seek the waterline from either side. The sound stays on the bank as
// the visitor turns. Only repeat the search after moving through terrain.
export function findBank(x: number, z: number) {
  const dry = titanFloor(x, z, true) > 0;
  let distance = 32, east = 0, south = 0;
  for (let i = 0; i < 24; i++) {
    const dx = Math.cos(i * Math.PI/12), dz = Math.sin(i * Math.PI/12);
    for (let d = .5; d < distance; d += d < 6 ? .5 : 1.5) {
      if ((titanFloor(x + dx*d, z + dz*d, true) > 0) === dry) continue;
      distance = d;
      east = dx;
      south = dz;
      break;
    }
  }
  return { x: x + distance*east, z: z + distance*south, distance, east, south };
}

// Filtered air and liquid noise. No recorded assets, network or microphone.
// Separate uncorrelated sources keep the low air diffuse and the wash local.
function layer(ctx: AudioContext, bus: GainNode, frequency: number, duration: number) {
  const source = ctx.createBufferSource();
  const buffer = ctx.createBuffer(1, Math.floor(24000 * duration), 24000);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = .62;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  const pan = ctx.createStereoPanner();
  source.connect(filter).connect(gain).connect(pan).connect(bus);
  source.start();
  return (level: number, side: number, cutoff: number) => {
    const now = ctx.currentTime;
    gain.gain.setTargetAtTime(level, now, .12);
    pan.pan.setTargetAtTime(side, now, .055);
    filter.frequency.setTargetAtTime(cutoff, now, .15);
  };
}

function createTitanSound(ctx: AudioContext) {
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(ctx.destination);
  const air = layer(ctx, bus, 160, 5.73);
  const gust = layer(ctx, bus, 480, 7.17);
  const water = layer(ctx, bus, 1200, 4.87);
  let bank: ReturnType<typeof findBank> | undefined;
  let lastX = Infinity, lastZ = Infinity, last = -1;
  const silence = () => {
    bus.gain.cancelScheduledValues(ctx.currentTime);
    bus.gain.setTargetAtTime(0, ctx.currentTime, .035);
  };
  const hide = () => { if (document.hidden) silence(); };
  document.addEventListener('visibilitychange', hide);
  return {
    update(x: number, y: number, z: number, rightX: number, rightZ: number, mare: boolean,
      seconds: number, level: number) {
      const t = ctx.currentTime;
      if (t - last < 1/30) return;
      last = t;
      if (!level || document.hidden) { silence(); return; }
      if (mare && (!bank || Math.hypot(x-lastX, z-lastZ) > 1)) {
        bank = findBank(x, z);
        lastX = x;
        lastZ = z;
      }
      const breath = .52 + .21*Math.sin(.71*t + 1.4*Math.sin(.23*t)) + .17*Math.sin(1.17*t + .03*x);
      const wind = .76*rightX + .42*rightZ;
      air(.17 + .12*breath, -.25*wind, 115 + 100*breath);
      gust(.064*breath, wind, 330 + 390*breath);
      if (mare && bank) {
        const side = bank.east*rightX + bank.south*rightZ;
        const distance = Math.hypot(bank.distance, y);
        const proximity = Math.max(0, 1 - distance/32) / (1 + distance/9);
        const breaking = wash(bank.x, bank.z, seconds)*proximity;
        const ripple = wash(x, z, seconds) * .24 / (1 + Math.abs(y)/4);
        water(.48*(breaking + ripple), .91*side, 680 + 1450*breaking);
      } else water(0, 0, 680);
      bus.gain.cancelScheduledValues(t);
      bus.gain.setTargetAtTime(level, t, .09);
      // A lost XR frame loop must never leave sound running indefinitely.
      bus.gain.setTargetAtTime(0, t + .45, .08);
    },
    close() {
      document.removeEventListener('visibilitychange', hide);
      silence();
      setTimeout(() => { void ctx.close().catch(() => {}); }, 180);
    },
  };
}

const presets = [
  { icon: 'soundOff', label: 'Enable illustrated Titan sounds', volume: 0 },
  { icon: 'soundLow', label: 'Raise Titan sounds', volume: .22 },
  { icon: 'soundHigh', label: 'Mute Titan sounds', volume: .48 },
] as const;

export function useTitanSound(visible: boolean, talking: boolean, paused: boolean) {
  const [index, setIndex] = useState(0);
  const audio = useRef<ReturnType<typeof createTitanSound> | null>(null);
  const stop = () => {
    audio.current?.close();
    audio.current = null;
  };
  if (!visible && index !== 0) setIndex(0);
  useEffect(() => {
    if (visible) return stop;
  }, [visible]);
  const set = (next: number) => {
    if (!visible) return;
    if (!next) stop();
    else if (!audio.current) {
      let ctx: AudioContext | undefined;
      try {
        ctx = new AudioContext();
        const instance = audio.current = createTitanSound(ctx);
        void ctx.resume().catch(() => {
          if (audio.current === instance) { stop(); setIndex(0); }
        });
      } catch {
        void ctx?.close().catch(() => {});
        return;
      }
    }
    setIndex(next);
  };
  const preset = presets[index];
  return {
    ...preset, enabled: index !== 0,
    cycle: () => set((index + 1) % presets.length),
    update(x: number, y: number, z: number, rightX: number, rightZ: number, mare: boolean,
      seconds: number, hidden = false) {
      audio.current?.update(x,y,z,rightX,rightZ,mare,seconds,paused || hidden ? 0 : preset.volume*(talking ? .32 : 1));
    },
    answer(message: string) {
      const q = message.toLowerCase().replace(/[.!?]/g,'').trim().replace(/^(?:stella,? |please )/, '');
      if (/^(?:mute|turn off) (?:the )?(?:titan |ambient |environmental )?sounds?$/.test(q)) {
        set(0);
        return 'Titan sounds off. Stella’s voice stays on.';
      }
      if (/^(?:what am i hearing|what is that sound|are (?:these|those|the) sounds real|is (?:this|that|the) sound real|how do i turn on (?:the )?sound)$/.test(q))
        return 'Titan wind and shoreline sounds are an artistic interpretation. The waves follow the illustrated sea. Use the speaker icon for soft, louder or off.';
    },
  };
}
