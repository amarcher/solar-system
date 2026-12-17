import { expect, it, vi } from 'vitest';
import { assemblyPart, craftReading } from './parts';

it('selects printed components and leaves the fuselage clear', () => {
  expect(assemblyPart(2, 0.09)).toBe('skids');
  expect(assemblyPart(1, 0.88)).toBeUndefined();
  expect(assemblyPart(6, 0.05)).toBeUndefined();
  expect(assemblyPart(5, 1.42)).toBe('antenna');
  for (const i of [7, 8, 9, 10]) expect(assemblyPart(i, 0.9)).toBe('rotors');
});

it('keeps questions independent of pointing and recognizes a follow-up', () => {
  const select = vi.fn();
  expect(craftReading('How does Dragonfly talk to Earth?', undefined, select)).toContain('science data');
  expect(craftReading('How many rotors are there?', undefined, select)).toContain('eight');
  expect(craftReading('Do not highlight the antenna', undefined, select)).toBeUndefined();
  expect(craftReading('Show the rotors then fly', undefined, select)).toBeUndefined();
  expect(select).not.toHaveBeenCalled();
  craftReading('Stella, can you point out Dragonfly’s high-gain antenna?', undefined, select);
  expect(select).toHaveBeenCalledWith('antenna');
  expect(craftReading('What does that do?', 'antenna', select)).toContain('motorized arm');
  craftReading('Clear highlight', 'antenna', select);
  expect(select).toHaveBeenLastCalledWith();
});

it('allows an explicit close-up on approach only when the site permits it', () => {
  const frame = vi.fn(() => 'Still descending.');
  expect(craftReading('What are the skids?', undefined, undefined, frame)).toContain('runners');
  expect(frame).not.toHaveBeenCalled();
  expect(craftReading('Show me the skids', undefined, undefined, frame)).toBe('Still descending.');
  expect(frame).toHaveBeenCalledWith('skids');
  expect(craftReading('Show the antenna', undefined, undefined, () => {})).toContain('highlighted');
});
