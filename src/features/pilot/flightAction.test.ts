import { expect, it, vi } from 'vitest';
import { commandShortcut, runFlightAction } from './flightAction';
import { neutral, parseCommand, type Pilot } from './model';
import { guideRequest } from '../../voice/guideRequests';

it.each([
  'How deep is Kraken Mare?',
  'Do not show me the news.',
  'Tell me about tidal heating.',
  'Is there life on Titan’s dunes?',
  'Why are the waves so small?',
  'Never take me to Europa',
  'Show me Europa then land on Titan',
  'Who writes the space news?',
])('keeps the current scene for %s', (text) => {
  expect(guideRequest(text, true) ?? commandShortcut(text) ?? parseCommand(text)).toBeUndefined();
});
it('distinguishes a flight over the current sea from choosing a new destination', () => {
  expect(guideRequest('Fly over the waves', true)).toBe('fly');
  expect(commandShortcut('Kraken Mare')).toBe('kraken');
  expect(guideRequest('Kraken Mare', true)).toBeUndefined();
  expect(parseCommand('Stella, could you show me Mars?')?.[1]?.id).toBe('mars');
});
it('requires a selected surface point and keeps the selected coordinates on landing', () => {
  const send = vi.fn();
  const pilot: Pilot = {
    place: { level: 'orbit', planet: 'jupiter', moon: 'europa' },
    aim: neutral(),
    send,
    cinema: false,
    instant: false,
  };
  expect(runFlightAction(pilot, 'touchdown')).toContain('Tap a spot');
  expect(send).not.toHaveBeenCalled();
  pilot.landingTarget = { kind: 'moon', name: 'Europa', id: 'europa', site: [0, 1, 0] };
  runFlightAction(pilot, 'touchdown');
  expect(send).toHaveBeenCalledWith('land', pilot.landingTarget);
});
