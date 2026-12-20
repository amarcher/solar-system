import { expect, it } from 'vitest';
import { galleryRequest, previewIndex, relatedScenes } from './nearby';

it('offers the three comparison moons in order and omits the active scene after travel', () => {
  const orbit = { planet: 'jupiter', level: 'orbit' } as const;
  expect(relatedScenes(orbit, 'tide-lineup')).toEqual([
    'io-flex', 'europa-flex', 'ganymede-flex', 'resonance',
  ]);
  expect(relatedScenes({ ...orbit, moon: 'io' }, 'io-flex')).toEqual([
    'io-heat', 'io-plains', 'tide-lineup', 'resonance',
  ]);
});

it('keeps Titan maps local and leaves sea passage navigation to the flight controls', () => {
  const site = { planet: 'saturn', moon: 'titan', level: 'surface' } as const;
  expect(relatedScenes(site, 'titan', true)).toEqual(['kraken', 'radar', 'landingMap', 'huygens']);
  expect(relatedScenes(site, 'titan')).toEqual(['kraken']);
  expect(relatedScenes(site, 'kraken', true)).toEqual([]);
  expect(relatedScenes({ planet: 'earth', level: 'orbit' })).toEqual([]);
  expect(relatedScenes({ planet: 'jupiter', level: 'system' })).toEqual([]);
});

it('accepts a deliberate selection within the visible row', () => {
  expect(previewIndex('The second one', 3)).toBe(1);
  expect(previewIndex('Stella, open the last scene', 3)).toBe(2);
  expect(previewIndex('option 2', 2)).toBe(1);
  for (const text of [
    'What is the second one?', 'Do not open the first one', 'third one',
    'first one then land', 'option 0',
  ]) expect(previewIndex(text, 2)).toBeUndefined();
});

it('keeps a gallery preview separate from a visit', () => {
  expect(galleryRequest('Preview the second one', 16)).toEqual({ index: 1, preview: true });
  expect(galleryRequest('What’s this one?', 16, 2)).toEqual({ index: 2, describe: true });
  expect(galleryRequest('Tell me about that scene', 2, 3)).toBeUndefined();
  expect(galleryRequest('What is this one?', 16)).toBeUndefined();
  expect(galleryRequest('Preview 2', 16)).toEqual({ index: 1, preview: true });
  expect(galleryRequest('Open that one', 16, 1)).toEqual({ index: 1, preview: false });
  expect(galleryRequest('Open the fifteenth scene', 16)).toEqual({ index: 14, preview: false });
  expect(galleryRequest('Scene sixteen', 16)).toEqual({ index: 15, preview: false });
  expect(galleryRequest('What is the second one?', 16)).toEqual({ index: 1, describe: true });
  for (const message of ['Open that one', 'Preview 17', 'Don’t preview scene one', 'Open option 3 then land'])
    expect(galleryRequest(message, 16)).toBeUndefined();
});

it('resolves named previews against the visible choices without starting a visit',()=>{
  const ids=['kraken','ring-ice','inside-io','titan'];
  expect(galleryRequest('Preview Saturn’s rings',4,-1,ids)).toEqual({index:1,preview:true});
  expect(galleryRequest('Open the Io cutaway',4,-1,ids)).toEqual({index:2,preview:false});
  expect(galleryRequest('Preview Dragonfly',4,-1,ids)).toEqual({index:3,preview:true});
  expect(galleryRequest('Preview the rings',2,-1,['kraken','titan'])).toBeUndefined();
  expect(galleryRequest('Do not open the rings',4,-1,ids)).toBeUndefined();
  expect(galleryRequest('Preview the terrifying one',4,-1,ids)).toBeUndefined();
  const first=['earth-night','kraken','io-heat'];
  expect(galleryRequest('Preview the terrifying one',3,-1,first)).toEqual({index:2,preview:true});
  expect(galleryRequest('Open the beautiful one',3,-1,first)).toEqual({index:1,preview:false});
  expect(galleryRequest('Preview city lights',3,-1,first)).toEqual({index:0,preview:true});
  expect(galleryRequest('Open the twentieth scene',20)).toEqual({index:19,preview:false});
  expect(galleryRequest('Open scene nineteen',19)).toEqual({index:18,preview:false});
});
