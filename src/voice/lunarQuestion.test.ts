import { expect, it } from 'vitest';
import { asksAboutLunarPhases } from './lunarQuestion';

it.each(['Why does the Moon change shape?', 'How come the moon looks different?', 'Show me the phases of the Moon', 'Explain lunar phases'])('opens the flight for %s', text => {
  expect(asksAboutLunarPhases(text)).toBe(true);
});
it.each(['What phase is the Moon tonight?', 'Go to the Moon', 'Don’t show me lunar phases', 'Why does Earth change shape?'])('keeps the scene for %s', text => {
  expect(asksAboutLunarPhases(text)).toBe(false);
});
