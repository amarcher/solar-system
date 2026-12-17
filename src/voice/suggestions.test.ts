import { expect, it } from 'vitest';
import { sceneSuggestions } from './suggestions';

const titan = { platform: 'screen', world: 'titan', current: 'kraken' } as const;
it('offers an observation or another experience without moving until the next explicit reply', () => {
  const s = sceneSuggestions();
  expect(s.reply('Yes', titan)).toBeUndefined();
  expect(s.reply('Stella, what should we see next?', titan)).toMatchObject({ preview: 'polar' });
  expect(s.reply('Something else?', titan)).toMatchObject({ preview: 'titan' });
  expect(s.reply('Yes, please!', titan)).toEqual({ open: 'titan' });
  expect(s.reply('Yes', titan)).toBeUndefined();
});
it('expires on a changed view, timeout, rejection or intervening question', () => {
  const s = sceneSuggestions();
  for (const message of ['No thanks', 'What is Titan?', 'Yes, but later', 'Never mind']) {
    s.reply('Any suggestions?', titan);
    expect(s.reply(message, titan) ?? {}).not.toHaveProperty('open');
    expect(s.reply('Yes', titan)).toBeUndefined();
  }
  s.reply('Where should we go?', titan, 10);
  expect(s.reply('Sure', titan, 46000)).toMatchObject({ message: expect.stringContaining('expired') });
  s.reply('Where should we go?', titan);
  expect(s.reply('Sure', { platform: 'screen', world: 'io' })).not.toHaveProperty('open');
});
it('chooses reachable subjects by world and device', () => {
  const s = sceneSuggestions();
  expect(s.reply('What’s interesting here?', { platform: 'ar', world: 'titan' })).toMatchObject({
    preview: 'inspect-dragonfly',
  });
  expect(s.reply('What do you recommend?', { platform: 'vr', world: 'titan' })).toMatchObject({
    preview: 'titan',
  });
  expect(s.reply('Any suggestions?', { platform: 'ar', world: 'mars' })).toMatchObject({
    preview: 'curiosity',
  });
  expect(s.reply('Any suggestions?', { platform: 'screen', current: 'resonance' })).toMatchObject({
    preview: 'tide-lineup',
  });
  expect(s.reply('Any suggestions?', { platform: 'screen', current: 'io-flex' })).toMatchObject({
    preview: 'io-heat',
  });
});
