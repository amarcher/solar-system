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

it.each(['screen', 'vr', 'ar'] as const)('offers a tidal comparison and waits for assent in %s', platform => {
  const s = sceneSuggestions();
  const europa = { platform, current: 'europa-flex' } as const;
  const ganymede = { platform, current: 'ganymede-flex' } as const;
  expect(s.reply('Any suggestions?', europa)).toMatchObject({ preview: 'ganymede-flex' });
  expect(s.reply('Yes', europa)).toEqual({ open: 'ganymede-flex' });
  expect(s.reply('Any suggestions?', ganymede)).toMatchObject({ preview: 'tide-lineup' });
  expect(s.reply('Yes', ganymede)).toEqual({ open: 'tide-lineup' });
});

it('offers reachable pictures and waits for a request before showing anything', () => {
  const s = sceneSuggestions();
  const actions: string[] = [];
  const select = (id: string, preview: boolean) => {
    actions.push((preview ? 'preview ' : 'open ') + id);
    return 'handled';
  };
  const gallery = { ids: ['prokofiev', 'mercury-dawn'], select };
  const view = { world: 'mercury', platform: 'ar', gallery } as const;
  expect(s.reply('What is interesting here?', view)).toMatchObject({
    message: expect.stringContaining('rise twice'),
  });
  expect(s.reply('Another idea?', view)).toMatchObject({ message: expect.stringContaining('ice can hide') });
  expect(actions).toEqual([]);
  s.reply('Can I see a preview?', view);
  expect(actions).toEqual(['preview prokofiev']);
  const focused = { ...view, gallery: { ...gallery, focused: 'prokofiev' } };
  s.reply('Yes', focused);
  s.reply('Yes', focused);
  expect(actions).toEqual(['preview prokofiev', 'open prokofiev']);
});

it('never accepts an expired or displaced picture', () => {
  const s = sceneSuggestions();
  const gallery = {
    ids: ['uranus-year', 'uranus-flight'],
    select: (_id: string, preview: boolean) => {
      expect(preview).toBe(true);
      return 'previewing';
    },
  };
  const view = { world: 'uranus', platform: 'vr', gallery } as const;
  for (const change of [
    { gallery: undefined },
    { gallery: { ...gallery, focused: 'uranus-flight' } },
    { gallery: { ...gallery, focused: 'uranus-year', ids: ['uranus-year'] } },
    { gallery: { ...gallery, focused: 'uranus-year' }, world: 'neptune' },
  ]) {
    s.reply('Any suggestions?', view);
    s.reply('Preview it', view);
    expect(s.reply('Sure', { ...view, ...change })).toMatchObject({ message: expect.stringContaining('expired') });
  }
  s.reply('Any suggestions?', view, 10);
  expect(s.reply('Preview it', view, 45011)).toMatchObject({ message: expect.stringContaining('expired') });
});

it('does not offer an unavailable cloud flight in the room', () => {
  const s = sceneSuggestions();
  const room = {
    platform: 'ar',
    world: 'neptune',
    gallery: { ids: ['neptune-pass'], select: () => undefined },
  } as const;
  expect(s.reply("What's cool here?", room)).toMatchObject({ message: expect.stringContaining('Voyager 2') });
  expect(s.reply('What else?', room)).toMatchObject({ message: expect.stringContaining('my picks here') });
  expect(s.reply('Yes', room)).toBeUndefined();
});

it.each(['screen', 'vr', 'ar'] as const)('separates a strange-world question, evidence and a visit in %s', platform => {
  const s = sceneSuggestions();
  const here = { platform };
  const question = 'Stella, what’s the strangest place in the solar system?';
  expect(s.reply(question, here)).toMatchObject({ preview: platform === 'ar' ? 'polar' : 'kraken' });
  expect(s.reply('How is that possible?', here)).toMatchObject({ message: expect.stringContaining('water ice') });
  expect(s.reply('How do we know?', here)).toMatchObject({ preview: 'polar' });
  expect(s.reply('Yes please', here)).toEqual({ open: 'polar' });
  expect(s.reply('Yes', here)).toBeUndefined();
  s.reply(question, here);
  expect(s.reply('Another one?', here)).toMatchObject({ preview: platform === 'ar' ? 'io-heat' : 'io-plains' });
  expect(s.reply('Why is Io so hot?', here)).toMatchObject({ preview: 'io-flex' });
  expect(s.reply('Yes', here)).toEqual({ open: 'io-flex' });
  s.reply(question, here);
  s.reply('What else?', here);
  expect(s.reply('How do scientists know?', here)).toMatchObject({ preview: 'io-heat' });
  expect(s.reply('Take me there', here)).toEqual({ open: platform === 'ar' ? 'io-heat' : 'io-plains' });
  expect(s.reply('Show me somewhere unusual', here)).toEqual({ open: platform === 'ar' ? 'polar' : 'kraken' });
});

it('keeps a fact question in place and drops stale or declined suggestions', () => {
  const s = sceneSuggestions();
  const ask = 'What is the weirdest moon?';
  expect(s.reply(ask, titan, 0)).toMatchObject({ preview: 'io-plains' });
  expect(s.reply('Show me the evidence', titan, 45001)).toBeUndefined();
  s.reply(ask, titan);
  expect(s.reply('Yes', { platform:'screen' })).toMatchObject({ message: expect.stringContaining('expired') });
  s.reply(ask, titan);
  s.reply('No thanks', titan);
  expect(s.reply('Take me there', titan)).toBeUndefined();
  expect(s.reply('Do not show me somewhere weird', titan)).toBeUndefined();
  expect(s.reply('What is the strangest planet?', titan)).toBeUndefined();
  expect(s.reply(ask, undefined)).toBeUndefined();
});

it('uses the visible landscape for a fresh evidence request after arrival', () => {
  const s = sceneSuggestions();
  expect(s.reply('Show me the evidence', titan)).toEqual({ open: 'polar' });
  expect(s.reply('Show me the measurements', { platform: 'vr', current: 'io-plains' })).toEqual({ open: 'io-heat' });
  expect(s.reply('Show me the data', { platform: 'screen', current: 'europa' })).toBeUndefined();
});

it('resolves another pick after arrival without storing an unconfirmed destination', () => {
  const s = sceneSuggestions();
  const io = { platform: 'screen', current: 'io-plains' } as const;
  s.reply('What is the weirdest place?', { platform: 'screen' });
  expect(s.reply('Take me there', { platform: 'screen' })).toEqual({ open: 'kraken' });
  expect(s.reply('Yes', titan)).toBeUndefined();
  expect(s.reply('Another one?', titan)).toMatchObject({ preview: 'io-plains' });
  expect(s.reply('Yes', titan)).toEqual({ open: 'io-plains' });
  expect(s.reply('Another one?', io)).toMatchObject({ preview: 'kraken' });
  s.clear();
  expect(s.reply('Another one?', { platform: 'screen', current: 'europa' })).toBeUndefined();
  expect(s.reply('Another one?', { platform: 'ar', current: 'io-heat' })).toMatchObject({ preview: 'polar' });
});

it('returns to Juno measurements only in the Io flex context', () => {
  const s = sceneSuggestions();
  for (const platform of ['screen', 'ar', 'vr'] as const) {
    const io = { platform, current: 'io-flex', world: 'io' } as const;
    expect(s.reply('Stella, back to the reading!', io)).toEqual({ open: 'io-heat' });
    expect(s.reply('Take me back to that hot spot', io)).toEqual({ open: 'io-heat' });
    expect(s.reply('Back to the reading', titan)).toBeUndefined();
    expect(s.reply('Land here', io)).toBeUndefined();
  }
});

it.each(['screen', 'ar', 'vr'] as const)('connects Io’s heat to the right measurement in %s', platform => {
  const s = sceneSuggestions();
  const start = { platform, current: 'kraken' } as const;
  const flex = { platform, current: 'io-flex', world: 'io' } as const;
  expect(s.reply('Stella, what heats Io?', start)).toMatchObject({ preview: 'io-flex' });
  expect(s.reply('How do scientists know that?', start)).toMatchObject({
    preview: 'io-flex', message: expect.stringContaining('radio signal'),
  });
  expect(s.reply('Can you show me how?', start)).toEqual({ open: 'io-flex' });
  expect(s.reply('How did Juno measure it?', flex)).toMatchObject({
    preview: 'io-heat', message: expect.stringContaining('measure how much Io flexes'),
  });
  expect(s.reply('Yes', flex)).toEqual({ open: 'io-heat' });
  expect(s.reply('Yes', flex)).toBeUndefined();
  expect(s.reply('Show us where the heat escapes', flex)).toEqual({ open: 'io-heat' });
  s.reply('What keeps Io hot?', start);
  expect(s.reply('Show me the evidence', start)).toMatchObject({
    preview: 'io-flex', message: expect.stringContaining('radio signal'),
  });
  expect(s.reply('Show me the heat map', start)).toEqual({ open: 'io-heat' });
  s.reply('What keeps Io hot?', start, 0);
  expect(s.reply('Show me how', start, 45001)).toBeUndefined();
  s.reply('Why is Io hot?', start);
  expect(s.reply('Show me how', { platform })).toBeUndefined();
  expect(s.reply('Show me', { platform })).toBeUndefined();
});
