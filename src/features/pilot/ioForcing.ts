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
  'The switch isolates how repeated tugs help keep Io’s orbit oval. The moons keep their 4:2:1 rhythm. The timescale is invented to show slow changes in seconds. Closing the cutaway resets this experiment.';
export function forcingBrief(off: boolean) {
  return off
    ? 'Resonant tugs off. As time runs, tidal friction rounds Io’s orbit. Compare the solid amber track with the dashed blue trace of Io’s original oval. Watch the golden pulses fade. Jupiter still raises a bulge. Ask “How much eccentricity is left?” Say “restore resonant tugs”. ' + forcingNote
    : 'Resonant tugs on. Europa and Ganymede help sustain Io’s orbital eccentricity. Say “turn off resonant tugs” to see why that matters. ' + forcingNote;
}
export const forcingExplanation =
  'Without the repeated tugs, tidal friction would gradually round Io’s orbit. Jupiter would still raise a bulge, but its size would change less. The rock would keep some heat. Say “Show me what happens without the tugs” to try the accelerated model.';
export function forcingReading(state?: IoForcing) {
  const percent = Math.round(100 * (state?.fraction ?? 1));
  return 'Io retains ' + percent + '% of the illustrated orbit’s original eccentricity. ' +
    'This measures the oval shape. The glow illustrates flexing, and Io would retain heat. ' + forcingBrief(state?.driven === false);
}

// Only an explicit demonstration can open the section. A question about
// the remaining eccentricity must leave the current viewpoint alone.
export function forcingRequest(message: string, inside = true) {
  const text = message.trim().toLowerCase().replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '').replace(/^(?:(?:could|would|can) (?:you|we) )?(?:please )?/, '');
  if (/^what (?:(?:happens|would happen) )?if (?:europa and ganymede|ganymede and europa) (?:stop|stopped) (?:tugging|pulling) on io$/.test(text)) return 'explain';
  if (/^(?:show(?: me| us)?|see|watch) what (?:happens|would happen) (?:if (?:europa and ganymede|ganymede and europa) (?:stop|stopped) (?:tugging|pulling) on io|without (?:the )?(?:resonant |repeated )?tugs)$/.test(text)) return 'off';
  if (/^(?:turn off|switch off|remove|stop|disable) (?:the )?(?:(?:resonant |repeated |orbital )?tugs|resonant forcing)$/.test(text)) return 'off';
  if (!inside) return;
  if (/^(?:turn on|switch on|restore|bring back|enable) (?:the )?(?:(?:resonant |repeated |orbital )?tugs|resonant forcing)$|^turn (?:the )?(?:resonant )?tugs back on$/.test(text)) return 'on';
  if (/^(?:how (?:oval|round|eccentric) is (?:io['’]s|the) orbit|how much eccentricity is left|what happens without (?:the )?(?:resonant )?tugs)(?: right now| now)?$/.test(text)) return 'read';
}
