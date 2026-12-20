import { expect, it, vi } from 'vitest';
import { createOrbitGuide, orbitRequest, OrbitPointers } from './orbitGuide';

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

it('identifies a live hit and keeps the answer for deliberate focus when the ray moves', () => {
  const pointers = new OrbitPointers();
  const guide = createOrbitGuide('jupiter', id => 'Lit ' + id, () => pointers.read());
  const session = {};
  const say = (text:string) => guide(text, session);
  pointers.aim(1, 'europa');
  expect(say('Stella, what’s that?')).toContain('Europa orbits Jupiter');
  pointers.aim(1, 'io');
  expect(say('Tell me about it')).toContain('3122 km');
  expect(say('Take me there')).toMatchObject({visit:{id:'europa'}});
  expect(say('Take me there')).toBeUndefined();
  expect(say('What moon is this?')).toContain('Io orbits Jupiter');
  pointers.aim(2, 'ganymede');
  expect(say('What am I pointing at?')).toContain('lower one hand');
  expect(say('Take me there')).toBeUndefined();
  pointers.leave(2, 'ganymede');
  pointers.aim(1, 'titan');
  pointers.leave(1, 'io');
  expect(pointers.read()).toBe('titan');
  expect(say('What is that?')).toContain('Do not guess');
  expect(say('What is that sound?')).toBeUndefined();
});

it('expires disconnected rays and distinguishes a voice highlight from physical input', () => {
  const now = vi.spyOn(performance, 'now').mockReturnValue(0);
  try {
    const pointers = new OrbitPointers();
    const guide = createOrbitGuide(undefined, id => id, () => pointers.read());
    const session = {};
    guide('Which one is Jupiter?', session);
    expect(guide("What's that?", session)).toContain('Do not guess');
    pointers.aim(3, 'saturn');
    pointers.aim(4, 'saturn');
    expect(guide("What's that planet?", session)).toContain('Saturn orbits the Sun');
    now.mockReturnValue(700);
    expect(guide('Identify that one', session)).toContain('Do not guess');
  } finally {
    now.mockRestore();
  }
});

it('bridges a late transcript after a steady point, but never holds a sweep or a disconnected ray', () => {
  const time = vi.spyOn(performance, 'now').mockReturnValue(0);
  try {
    const p = new OrbitPointers();
    p.aim(1, 'mars');
    time.mockReturnValue(100);
    p.leave(1, 'mars');
    expect(p.read()).toBeUndefined();
    p.aim(1, 'earth');
    time.mockReturnValue(500);
    p.leave(1, 'earth');
    time.mockReturnValue(1450);
    expect(p.read()).toBe('earth');
    time.mockReturnValue(2000);
    expect(p.read()).toBeUndefined();
    p.aim(1, 'io');
    time.mockReturnValue(2700);
    p.leave(1, 'io');
    expect(p.read()).toBeUndefined();
    p.aim(1, 'io');
    p.aim(2, 'europa');
    time.mockReturnValue(3100);
    p.leave(2, 'europa');
    p.leave(1, 'io');
    expect(p.read()).toBeUndefined();
  } finally {
    time.mockRestore();
  }
});

it('compares two simultaneous targets, or one named and one pointed moon, without picking a travel target', () => {
  const p = new OrbitPointers();
  const trace = vi.fn(()=> 'gold');
  const guide = createOrbitGuide('jupiter', trace, () => p.read());
  const session = {};
  const say = (text:string) => guide(text, session);
  p.aim(1,'europa');
  p.aim(2,'ganymede');
  expect(say('Which of these two is bigger?')).toContain('Ganymede is about 1.69 times as wide as Europa');
  expect(trace).toHaveBeenCalledWith('europa','ganymede');
  expect(say('Take me there')).toContain('Ask which world');
  expect(say('Take me to the smaller one')).toMatchObject({visit:{id:'europa'}});
  expect(say('Visit the larger one')).toBeUndefined();
  p.leave(2,'ganymede');
  say('Which one is Io?');
  expect(guide('Which is larger?', {})).toContain('No pair');
  say('Which one is Io?');
  expect(say('Which is smaller?')).toContain('Io is about 1.17 times as wide as Europa');
  expect(say('Fly to the bigger one')).toMatchObject({visit:{id:'io'}});
  expect(say('Which one is brighter?')).toBeUndefined();
  p.aim(2,'titan');
  expect(say('Which one is bigger?')).toContain('No pair');
});
