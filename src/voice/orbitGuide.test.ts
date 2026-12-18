import { expect, it, vi } from 'vitest';
import { createOrbitGuide, orbitRequest } from './orbitGuide';

it('separates identification and orbit cues from travel and science questions', () => {
  const trace = vi.fn((id:string) => 'Tracing ' + id);
  expect(orbitRequest('Stella, which one is Europa?', 'jupiter', trace)).toContain('Tracing europa');
  expect(orbitRequest('Can you show me Titan’s orbit?', 'saturn', trace)).toContain('Tracing titan');
  expect(orbitRequest('Trace the path of Jupiter', undefined, trace)).toContain('Tracing jupiter');
  expect(orbitRequest('Point out the Moon', 'earth', trace)).toContain('Tracing moon');
  expect(orbitRequest('Which one is Io?', 'saturn', trace)).toContain('open Jupiter');
  expect(orbitRequest('Which one is Io?', undefined, trace)).toContain('open Jupiter');
  for (const text of ['Go to Io', 'Show me Europa', 'Which one is larger?', 'Why is Io’s orbit elliptical?', 'Show Io flex'])
    expect(orbitRequest(text, 'jupiter', trace)).toBeUndefined();
  expect(trace).toHaveBeenCalledTimes(4);
});

it('continues past the highlight and follows up in place until explicit travel', () => {
  const time = vi.spyOn(performance, 'now').mockReturnValue(100);
  try {
    const trace = vi.fn(() => 'lit');
    const guide = createOrbitGuide('jupiter', trace);
    const session = {};
    const say = (s: string) => guide(s, session);
    say('Which one is Europa?');
    time.mockReturnValue(9100);
    expect(say('How long does it take to go around?')).toContain('3.55 Earth days');
    expect(say('Show it again')).toContain('Europa orbits Jupiter');
    expect(say('Tell me about it')).toContain('3122 km');
    expect(say('Show me that rhythm')).toEqual({rhythm:true});
    expect(say('Take me there')).toBeUndefined();
    say('Which one is Io?');
    say('Which one is Ganymede?');
    expect(say('Can we fly there?')).toMatchObject({visit:{id:'ganymede'}});
    expect(say('Take me there')).toBeUndefined();
    for (const text of ['Which one is Titan?', 'What about Saturn?', 'Do not take me there']) {
      say('Point out Europa');
      say(text);
      expect(say('Take me there')).toBeUndefined();
    }
    say('Point out Europa');
    expect(guide('Take me there', {})).toBeUndefined();
    say('Point out Europa');
    time.mockReturnValue(60000);
    expect(say('Take me there')).toBeUndefined();
  } finally {
    time.mockRestore();
  }
});

it('only offers local scenes for a recently identified body in this conversation', () => {
  const guide = createOrbitGuide(undefined, () => 'highlighted');
  const session = {};
  const inquire = vi.fn((id: string, open: boolean) => (open ? 'Open ' : 'Describe ') + id);
  const say = (text: string) => guide(text, session, inquire);
  expect(say('What can I see there?')).toBeUndefined();
  say('Which one is Saturn?');
  expect(say('What can we see there?')).toBe('Describe saturn');
  expect(say('Show me the scenes there')).toBe('Open saturn');
  expect(say('Show me the scenes there')).toBeUndefined();
  say('Point out Jupiter');
  expect(guide('Open the scenes there', {}, inquire)).toBeUndefined();
  expect(inquire).toHaveBeenCalledTimes(2);
});
