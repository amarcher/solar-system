import {expect,it} from 'vitest';
import {coronagraphRequest,clipBrief} from './coronagraph';
import {newsTopic} from './newsTopic';

it('recognizes the star and requires context for playback commands',()=>{
  expect(newsTopic('Any news about Beta Carinae?')).toBe('Beta Carinae');
  expect(coronagraphRequest('Show me Roman’s coronagraph test',false,false)).toBe('open');
  expect(coronagraphRequest('Play the video',true,false)).toBe('open');
  expect(coronagraphRequest('Show me the last frame',true,true)).toBe('last');
  expect(coronagraphRequest('Show me the first frame',true,true)).toBe('first');
  for(const message of ['Play the video','Pause','Show me the first frame','Back','Do not play the Beta Carinae video'])
    expect(coronagraphRequest(message,false,false)).toBeUndefined();
});
it('withholds the demonstration until available and distinguishes it from planet detection',()=>{
  expect(clipBrief('failed')).toContain('unavailable');
  expect(clipBrief('loading')).not.toContain('Holding');
  expect(clipBrief('last')).toContain('No planet discovery');
});
