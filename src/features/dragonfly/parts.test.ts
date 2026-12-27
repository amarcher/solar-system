import { expect, it, vi } from 'vitest';
import { assemblyPart, coastHardware, craftReading } from './parts';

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

it('shows sample transfer only on the parked craft and answers without changing the view', () => {
  const frame = vi.fn();
  const select = vi.fn();
  expect(craftReading('How will Dragonfly collect samples?', undefined, select, frame)).toContain('Titan’s dense air');
  expect(craftReading('Where do the grains go?', 'skids', select, frame)).toContain('mass spectrometer');
  expect(craftReading('Where do the grains go?', 'antenna', select, frame)).toBeUndefined();
  expect(craftReading('Take a sample', undefined, select, frame, true)).toContain('lands');
  expect(craftReading('Do not take a sample', undefined, select, frame)).toBeUndefined();
  expect(craftReading('Collect a sample then fly', undefined, select, frame)).toBeUndefined();
  expect(frame).not.toHaveBeenCalled();
  expect(select).not.toHaveBeenCalled();
  expect(craftReading('Stella, show me how Dragonfly collects samples.', undefined, select, frame)).toContain('illustrated');
  expect(frame).toHaveBeenCalledWith('skids');
  expect(craftReading('Take a sample', undefined, select, ()=>'Still descending.')).toBe('Still descending.');
  craftReading('Trace the sample', undefined, select);
  expect(select).toHaveBeenLastCalledWith('skids');
  craftReading('Hide the sample path', 'skids', select);
  expect(select).toHaveBeenLastCalledWith();
});

it('distinguishes a ground survey from a physical sample', () => {
  const select = vi.fn();
  expect(craftReading('What does DraGNS measure?', 'skids', select)).toContain('without drilling');
  expect(craftReading('What are those blue dots?', 'dragns', select)).toContain('neutrons');
  expect(craftReading('Show me the detectors', undefined, select, undefined, true)).toContain('lands');
  expect(select).not.toHaveBeenCalled();
  expect(craftReading('Show me the detectors', 'skids', select)).toContain('gamma rays');
  expect(select).toHaveBeenCalledWith('dragns');
  expect(craftReading('Show me the drill', 'dragns', select)).toContain('molecules');
  expect(select).toHaveBeenLastCalledWith('skids');
});

it('only takes a sea visitor to the dunes on a hardware command', () => {
  const frame = vi.fn();
  expect(coastHardware('How big is it?')).toBe(false);
  for (const question of ['How does Dragonfly collect a sample?', 'How many rotors are there?']) {
    expect(coastHardware(question)).toBe(true);
    craftReading(question, undefined, undefined, frame);
  }
  expect(frame).not.toHaveBeenCalled();
  const request = 'Show me Dragonfly’s drill';
  expect(coastHardware(request)).toBe(true);
  craftReading(request, undefined, undefined, frame);
  expect(frame).toHaveBeenCalledOnce();
});
