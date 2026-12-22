import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { galleryCue } from '../../voice/discovery';
import { galleryRequest } from './nearby';
import { coverPath, sceneIdForPoster } from './sceneClips';
import { nearby, titles } from './worldShortcuts';

it('offers unique illustrated choices with a spoken description', () => {
  for (const choices of Object.values(nearby)) {
    expect(new Set(choices).size).toBe(choices.length);
    for (const id of choices) {
      expect(titles[id], id).toBeTruthy();
      expect(existsSync('public/scenes/' + coverPath(id)), id).toBe(true);
      expect(galleryCue(id), id).toBeTruthy();
    }
  }
});

it('keeps named study previews scoped to the open world', () => {
  for (const id of [
    'orion-flyby',
    'mercury-dawn',
    'prokofiev',
    'venus-descent',
    'uranus-year',
    'neptune-pass',
    'io-footprint',
    'europa-rise',
  ] as const) {
    const command = 'Preview ' + titles[id];
    expect(sceneIdForPoster(coverPath(id))).toBe(id);
    expect(existsSync('public/scenes/' + id + '.mp4')).toBe(true);
    for (const choices of Object.values(nearby)) {
      const index = choices.indexOf(id);
      if (id === 'europa-rise') {
        expect(galleryRequest('Rise from Europa', choices.length, -1, choices)).toEqual(
          index < 0 ? undefined : { index, preview: false },
        );
      }
      expect(galleryRequest(command, choices.length, -1, choices)).toEqual(
        index < 0 ? undefined : { index, preview: true },
      );
    }
  }
});
