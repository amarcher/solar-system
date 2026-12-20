import { expect, it } from 'vitest';
import { welcomeConversation } from './welcome';

it('resolves an invitation against the current viewing mode', () => {
  expect(welcomeConversation(true)('I think something a little scary.', 'ar')).toMatchObject({
    scene: 'io-heat',
  });
  expect(welcomeConversation(true)('Let’s go with the last one.', 'vr')).toMatchObject({
    scene: 'io-plains',
  });
  expect(welcomeConversation(true)('I want to go somewhere beautiful.', 'screen')).toMatchObject({
    scene: 'kraken',
  });
  expect(welcomeConversation(true)('Option 1 please!', 'vr')).toMatchObject({ scene: 'earth-night' });
  const answer = welcomeConversation(true);
  expect(answer('What are my choices?', 'vr')).toMatchObject({ kind: 'repeat' });
  expect(answer('Beautiful', 'ar')).toMatchObject({ kind: 'window' });
  expect(answer('Beautiful', 'ar')).toBeUndefined();
});

it('leaves ordinary navigation, commentary and refusals alone', () => {
  for (const text of [
    'Show me Earth',
    'Tell me about Titan',
    'Not somewhere terrifying',
    'Is Io scary?',
    'Beautiful planet!',
    'The first moon',
    'Show me a beautiful photograph',
    'Take me to Io',
    'Surprise me',
  ]) {
    const answer = welcomeConversation(true);
    expect(answer(text, 'screen')).toBeUndefined();
    expect(answer('Beautiful', 'screen')).toBeUndefined();
  }
  expect(welcomeConversation(true)('No thanks', 'ar')).toMatchObject({ kind: 'stay' });
});

it('requires an explicit request after time passes or a change of scene', () => {
  const reply = welcomeConversation(true, 0);
  expect(reply('The first one', 'screen', 61000)).toBeUndefined();
  expect(reply('Beautiful', 'ar')).toBeUndefined();
  expect(reply('Stella, show me something beautiful!', 'ar')).toMatchObject({ kind: 'window' });
  const moved = welcomeConversation(true);
  expect(moved('Familiar', undefined)).toBeUndefined();
  expect(moved('Familiar', 'vr')).toBeUndefined();
});
