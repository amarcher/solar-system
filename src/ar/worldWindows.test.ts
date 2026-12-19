import { expect, it } from 'vitest';
import { windowCommand, adjacentWindow, defaultWindow, windowBrief, windowNames, worlds } from './worldWindows';
it('selects a relevant scene and cycles through all three without a forced landing', () => {
  expect(defaultWindow(null)).toBe('kraken');
  expect(defaultWindow('titan')).toBe('kraken');
  expect(defaultWindow('saturn')).toBe('rings');
  expect(defaultWindow('jupiter')).toBe('europa');
  for (const world of worlds) {
    const next = adjacentWindow(world, 1);
    expect(next).not.toBe(world);
    expect(adjacentWindow(next, -1)).toBe(world);
    expect(windowCommand('Next window', world)).toBe(next);
    expect(windowCommand('previous portal', next)).toBe(world);
    expect(windowCommand('Enter ' + windowNames[next], world)).toBe(next);
    expect(windowCommand('Enter ' + windowNames[world], world)).toBe('enter');
    expect(windowBrief(world)).toContain('still in their room');
    expect(windowBrief(world)).toContain('Enter ' + windowNames[world]);
  }
});
it('avoids stealing unrelated navigation and questions', () => {
  expect(windowCommand('Stella, can we open a window to Saturn’s rings?')).toBe('rings');
  expect(windowCommand("Open a window to Saturn's rings")).toBe('rings');
  expect(windowCommand('Show me a portal to Europa.')).toBe('europa');
  for (const q of [
    'How old are the rings?',
    'next',
    'next stop',
    'take me to Europa',
    'open a window to the Sun',
    'go back',
    'next window',
    'enter',
  ]) {
    expect(windowCommand(q)).toBeUndefined();
  }
});
