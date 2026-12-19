// NASA describes repeated tugs maintaining eccentricity against tidal damping.
// https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/
// A secular teaching model. The unitless state is e / e_display. In the
// reference orbit a constant, orbit-averaged source balances linear loss.
// Four model seconds is a deliberately compressed e-folding time.
export type IoForcing = { driven: boolean; fraction: number };

export function advanceForcing(state: IoForcing, seconds: number) {
  const target = state.driven ? 1 : 0;
  state.fraction = target + (state.fraction - target) * Math.exp(-seconds / 4);
}

export function readForcing(encoded: string | null): IoForcing | undefined {
  const match = /^(on|off)-(0|[1-9]\d{0,5})$/.exec(encoded ?? '');
  if (match && Number(match[2]) <= 100000)
    return { driven: match[1] === 'on', fraction: Number(match[2]) / 100000 };
}

export const forcingLabel = (off: boolean) => off ? 'Restore resonant tugs' : 'Turn off resonant tugs';
export const forcingNote =
  'The switch isolates how repeated tugs help keep Io’s orbit oval. The moons keep their 4:2:1 rhythm. The timescale is invented to show slow changes in seconds.';
export function forcingBrief(off: boolean) {
  return off
    ? 'Resonant tugs off. As time runs, tidal friction rounds Io’s orbit. Watch the shape changes and golden pulses fade. Jupiter still raises a bulge. Ask “How much eccentricity is left?” Say “restore resonant tugs”. ' + forcingNote
    : 'Resonant tugs on. Europa and Ganymede help sustain Io’s orbital eccentricity. Say “turn off resonant tugs” to see why that matters. ' + forcingNote;
}
export function forcingReading(state?: IoForcing) {
  const percent = Math.round(100 * (state?.fraction ?? 1));
  return 'Io retains ' + percent + '% of the illustrated orbit’s original eccentricity. ' +
    'This measures the oval shape. The glow illustrates flexing, and Io would retain heat. ' + forcingBrief(state?.driven === false);
}

export function forcingRequest(message: string) {
  const text = message.trim().toLowerCase().replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '').replace(/^(?:(?:could|would|can) (?:you|we) )?(?:please )?/, '');
  if (/^(?:turn off|switch off|remove|stop|disable) (?:the )?(?:(?:resonant |repeated |orbital )?tugs|resonant forcing)$/.test(text)) return 'off';
  if (/^(?:turn on|switch on|restore|bring back|enable) (?:the )?(?:(?:resonant |repeated |orbital )?tugs|resonant forcing)$|^turn (?:the )?(?:resonant )?tugs back on$/.test(text)) return 'on';
  if (/^(?:how (?:oval|round|eccentric) is (?:io['’]s|the) orbit|how much eccentricity is left|what happens without (?:the )?(?:resonant )?tugs)(?: right now| now)?$/.test(text)) return 'read';
}
