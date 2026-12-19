import { linkedJourney, routes } from './routes';
import { describe, it, expect } from 'vitest';
import { destination, journeyRequest, stops } from './outerWorlds';

describe('Outer Worlds', () => {
  it('never takes over ordinary navigation or pauses the simulation', () => {
    for (const q of [
      'pause',
      'next',
      'go back',
      'stop',
      'What is the next stop?',
      'Do we have to start the Outer Worlds journey?',
      'How do I resume the tour?',
    ]) {
      expect(journeyRequest(q, true)).toBeUndefined();
    }
    expect(journeyRequest('Next stop', false)).toBeUndefined();
    expect(journeyRequest('Stella, could we start the Outer Worlds journey?', false)).toBe('start');
    expect(journeyRequest('Pause the tour', true)).toBe('pause');
    expect(journeyRequest('resume journey', true)).toBe('resume');
    expect(journeyRequest('next stop!', true)).toBe('next');
    expect(journeyRequest('previous stop', true)).toBe('previous');
    expect(journeyRequest('end the journey', true)).toBe('finish');
  });
  it('keeps the bookmark through interruptions and finishes without a forced return', () => {
    let i = destination(-1, 'start');
    const visited = [];
    while (i >= 0 && visited.length <= stops.length) {
      visited.push(stops[i].scene);
      expect(destination(i, 'pause')).toBe(i);
      expect(destination(i, 'resume')).toBe(i);
      expect(destination(i, 'previous')).toBe(Math.max(0, i - 1));
      expect(destination(i, 'finish')).toBe(-1);
      i = destination(i, 'next');
    }
    expect(i).toBe(-1);
    expect(visited).toEqual(['kraken', 'ice', 'resonance', 'tide-lineup', 'europa']);
  });
});

describe('Guided journeys', () => {
  it('runs a demonstration only by request during a journey', () => {
    expect(journeyRequest('Start the Dance of the Moons', false)).toBe('dance');
    expect(journeyRequest('Can you show me this step?', true)).toBe('demonstrate');
    expect(journeyRequest('Show me this step', false)).toBeUndefined();
    expect(journeyRequest('Do not start the Dance of the Moons', true)).toBeUndefined();
  });
  it('identifies each stop by both journey and scene', () => {
    for (const [id, { chapters }] of Object.entries(routes)) {
      const query = new URLSearchParams({ journey: id });
      chapters.forEach(({ scene }, index) => {
        expect(linkedJourney(query, scene)).toEqual({ id, index });
        expect(destination(index, 'next', chapters.length)).toBe(
          index === chapters.length - 1 ? -1 : index + 1,
        );
      });
    }
    expect(linkedJourney(new URLSearchParams('journey=dance-of-moons'), 'ice')).toBeUndefined();
    expect(linkedJourney(new URLSearchParams('journey=other'), 'europa')).toBeUndefined();
  });
});
