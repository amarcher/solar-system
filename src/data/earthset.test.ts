import { expect, it } from 'vitest';
import { newsTopic, selectReports } from '../voice/newsTopic';
import { storyArchive } from '../voice/storyArchive';
import { earthsetCommand, earthsetReport } from './earthset';

it('dates Moon Joy separately from the flight and accepts spoken mission numbers', () => {
  for (const mission of ['Artemis two', 'Artemis 2', 'Artemis II']) {
    expect(newsTopic('Any news about ' + mission + '?')).toBe('Artemis II');
  }
  const topic = newsTopic('Any news about Moon Joy?');
  expect(topic).toBe('Moon Joy');
  expect(storyArchive(topic, Date.parse('2026-12-20'))).not.toContainEqual(earthsetReport);
  expect(storyArchive(topic, Date.parse('2027-04-01'))[0]).toEqual(earthsetReport);
  expect(selectReports([earthsetReport], 'Artemis II')).toEqual([earthsetReport]);
});

it('keeps generic destinations and factual questions out of the image viewer', () => {
  for (const message of [
    'Show Earth',
    'Zoom in on Earth',
    'What is Earthset?',
    'Show the Moon',
    'Find the horizon',
    'Go to Earth',
  ]) {
    expect(earthsetCommand(message, false)).toBeUndefined();
  }
  expect(earthsetCommand('Stella, can we see the Artemis II photo?', false)).toBe('full');
  expect(earthsetCommand('Show me Earth set', false)).toBe('full');
  expect(earthsetCommand('Go to Earth', true)).toBeUndefined();
});
