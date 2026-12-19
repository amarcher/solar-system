import { expect, it } from 'vitest';
import { ResonanceClock } from './alignment';
import { displayEccentricity } from './resonance';

function frame(clock: ResonanceClock, angles: number[], circular = false) {
  (['io', 'europa', 'ganymede'] as const).forEach((id, i) => {
    const angle = (angles[i] * Math.PI) / 180;
    clock.drawMoon(id, Math.cos(angle), -Math.sin(angle), circular ? 0 : displayEccentricity(id), 1);
  });
}

it('reads the last drawn directions through the zero crossing, independent of the inset', () => {
  const clock = new ResonanceClock();
  frame(clock, [358, 4, 210]);
  expect(clock.answer('Stella, which moons are lining up right now?')).toContain(
    'Io and Europa were about 6° apart',
  );
  expect(clock.answer('How far apart are Io and Ganymede?')).toContain('148°');
  const close = clock.observeMoons(() => {});
  frame(clock, [180, 0, 0]);
  close();
  expect(clock.answer('Are Europa and Ganymede aligned?')).toContain('were aligned');
  clock.advance(0.1);
  expect(clock.answer('Are Europa and Ganymede aligned?')).toContain('still being placed');
});

it('distinguishes forward motion from held views, reversed apsides, and a transition to circles', () => {
  const clock = new ResonanceClock();
  frame(clock, [90, 90, 270]);
  expect(clock.answer('Is Io stretching?')).toContain('relaxing');
  expect(clock.answer('Is it stretching?', 'europa')).toContain('stretching more');
  expect(clock.answer('Is Ganymede stretching?')).toContain('stretching more');
  expect(clock.answer('Is this moon stretching?', 'io', true)).toContain('was paused');
  clock.drawMoon('io', 1, 0, 0.034, 1);
  expect(clock.answer('Is Io stretching?')).toContain('changing orbit shapes');
  frame(clock, [0, 0, 0], true);
  expect(clock.answer('Is Europa stretching?')).toContain('steady');
  frame(clock, [0, 0, 180]);
  expect(clock.answer('Is Io at its closest?')).toContain('maximum stretch');
  expect(clock.answer('Is Europa at its farthest?')).toContain('minimum stretch');
});

it('times the next neighboring pair from the snapshot and preserves the hold', () => {
  const clock = new ResonanceClock(0.5);
  clock.seek('io-europa', true);
  frame(clock, [0, 0, 90]);
  const reply = clock.answer('How long until the next alignment?');
  expect(reply).toContain('Europa and Ganymede');
  expect(reply).toContain('16 seconds after you resume');
  expect(clock.current).toBe(8);
  expect(clock.held).toBe(true);
  clock.seek('replay-alignment');
  clock.advance(0.1);
  frame(clock, [359, 359.5, 89.75]);
  expect(clock.answer('Is Io stretching?')).toContain('in rewind');
  expect(clock.answer('Which moons line up next?')).not.toContain('seconds');
});

it('leaves commands, unrelated questions and ambiguous pronouns to the existing handlers', () => {
  const clock = new ResonanceClock();
  frame(clock, [0, 90, 180]);
  for (const question of [
    'Is it stretching?',
    'Show me Io stretching',
    'Next alignment',
    'Is Io stretching in real life?',
    'Is Io closer than Europa?',
    'How bright is Loki Patera?',
  ])
    expect(clock.answer(question, 'jupiter')).toBeUndefined();
});

it('identifies a non-neighbor alignment without claiming a link', () => {
  const clock = new ResonanceClock();
  frame(clock, [0, 180, 0]);
  expect(clock.answer('Which moons are lining up?')).toContain('Io and Ganymede were aligned');
  expect(clock.answer('Which moons are lining up?')).toContain('no link');
  expect(clock.answer('How long until the next alignment?')).toContain('8 seconds');
});

it('estimates mutual attraction from the drawn angle using uncompressed reference circles', () => {
  const clock = new ResonanceClock();
  const question = 'How hard are Io and Europa pulling on each other right now?';
  expect(clock.answer(question)).toContain('still being placed');
  frame(clock, [0, 180, 0]);
  expect(clock.answer(question)).toContain('1,093,000 km');
  expect(clock.answer(question)).toContain('about the same');
  frame(clock, [0, 0, 180]);
  expect(clock.answer(question)).toContain('19.2 times');
  expect(clock.answer('How strongly does Europa pull on Io?')).toContain('249,000 km');
  expect(clock.answer('How strong is gravity between Europa and Ganymede?')).toContain('about the same');
  frame(clock, [0, 90, 90], true);
  expect(clock.answer('How hard are Ganymede and Europa tugging on each other?')).toContain('19 times');
  expect(clock.answer('How hard does Io pull on Io?')).toBeUndefined();
  expect(clock.answer('How hard does Io pull on Europa in real life?')).toBeUndefined();
});

it('separates orbital conjunctions from the local horizon without referring to hidden guides', () => {
  const clock = new ResonanceClock();
  for (const angles of [[0, 0, 120], [180, 0, 180], [70, 90, 170]]) {
    frame(clock, angles);
    const answer = clock.answer('Which moons are lining up?', 'europa', true, 'surface');
    expect(answer).toContain('Jupiter’s center');
    expect(answer).toContain('Which moons are up?');
    expect(answer).not.toMatch(/gold|link/i);
  }
});

it('compares direct tides on the same moon separately from mutual force and heat', () => {
  const clock = new ResonanceClock();
  const compare = 'How strong is Europa’s tide on Io?';
  const rank = 'Which moon raises the strongest tide on Io?';
  expect(clock.answer(compare)).toContain('still being placed');
  frame(clock, [0, 180, 0]);
  expect(clock.answer(compare)).toContain('690,000 times');
  expect(clock.answer(rank)).toContain('Ganymede raised a stronger direct tide');
  frame(clock, [0, 0, 180]);
  expect(clock.answer(compare)).toContain('8,200 times');
  expect(clock.answer(rank)).toContain('Europa raised a stronger direct tide');
  expect(clock.answer('Which moon stretches it the most?', 'io', true, 'surface')).toBe(clock.answer(rank));
  expect(clock.answer('How much does Io stretch Europa?')).toContain('On Europa');
  expect(clock.answer('How strong is Europa’s tide on Europa?')).toBeUndefined();
  expect(clock.answer('Which moon stretches it the most?')).toBeUndefined();
  expect(clock.answer('How strong is Europa’s tide on Io tomorrow?')).toBeUndefined();
  clock.advance(0.1);
  expect(clock.answer(rank)).toContain('still being placed');
});

it('compares all three at the same phase and distinguishes a hold from movement', () => {
  const clock = new ResonanceClock();
  frame(clock,[270,270,0]);
  expect(clock.answer('Which moons are stretching right now?')).toContain('Io was stretching more, Europa was relaxing and Ganymede was at maximum stretch');
  expect(clock.answer('Which moons are relaxing?',undefined,true)).toContain('paused');
  frame(clock,[10,20,30],true);
  expect(clock.answer('How are the three moons flexing?')).toContain('steady');
  expect(clock.answer('Which moon is stretching most in real life?')).toBeUndefined();
});

it('resolves follow-ups from the currently shown pair and measures the current frame', () => {
  const clock = new ResonanceClock();
  const question = 'How hard are they pulling on each other?';
  const ask = (text: string, pair: 'io-europa' | 'europa-ganymede' = 'io-europa') =>
    clock.answer(text, 'jupiter', false, 'orbit', pair);
  frame(clock, [0, 0, 180]);
  expect(ask(question)).toContain('19.2 times');
  expect(ask('How strong is their pull right now?', 'europa-ganymede')).toContain('about the same');
  expect(ask('How far apart are they?', 'europa-ganymede')).toContain('180°');
  expect(ask('How far apart are they?', 'europa-ganymede')).toContain('1,742,000 km');
  expect(ask('How hard are Europa and Ganymede pulling on each other?')).toContain('about the same');
  expect(ask('How hard are they pulling on each other tomorrow?')).toBeUndefined();
  expect(clock.answer(question, 'jupiter')).toBeUndefined();
  expect(clock.answer(question, 'europa', false, 'surface', 'io-europa')).toBeUndefined();
  clock.advance(.02);
  expect(ask(question)).toContain('still being placed');
  frame(clock, [0, 180, 180]);
  expect(ask(question)).toContain('about the same');
  expect(ask('Stella, how strongly are they tugging on one another?', 'europa-ganymede')).toContain('19 times');
});

it('compares each moon to its own strongest illustrated Jupiter tide without changing the stop', () => {
  const clock = new ResonanceClock();
  clock.seekPull('io-europa','strongest',false,true);
  const before = clock.snapshot();
  frame(clock,[0,0,90]);
  expect(clock.answer('How strong is Jupiter’s tide on Io right now?')).toContain('100% of its maximum');
  expect(clock.answer("How strong is Jupiter's tidal pull on this moon?",'europa')).toContain('60% of its maximum');
  expect(clock.answer("How strong is Jupiter's tide on it?")).toBeUndefined();
  expect(clock.answer("How strong is Jupiter's tide on Callisto?")).toBeUndefined();
  frame(clock,[0,0,90],true);
  expect(clock.answer("How strong is Jupiter's tide on it?",'io')).toContain('77% of its maximum');
  clock.drawMoon('io',1,0,.03,1);
  expect(clock.answer("How strong is Jupiter's tide on Io?")).toContain('changing shape');
  expect(clock.snapshot()).toBe(before);
  expect(clock.held).toBe(true);
});

it('separates the mean orbit estimate from the staged drop for all three moons', () => {
  const clock = new ResonanceClock();
  frame(clock, [90, 20, 180]);
  const ask = (id: string) => clock.answer('How much does Jupiter’s tide really change on ' + id + '?');
  expect(ask('Io')).toMatch(/2.4%.*40%/);
  expect(ask('Europa')).toMatch(/5.3%.*40%/);
  expect(ask('Ganymede')).toMatch(/0.6%.*14.4%/);
  expect(ask('it')).toBeUndefined();
  frame(clock, [90, 20, 180], true);
  expect(clock.answer("How much does Jupiter's tidal pull change on this moon?", 'io')).toMatch(/2.4%.*constant/);
});

it('explains the held meeting without confusing mutual pull and tidal gradients', () => {
  const clock = new ResonanceClock();
  clock.restoreLap(16, 16);
  frame(clock, [0, 180, 180]);
  const why = 'Why does this alignment matter?';
  expect(clock.answer(why, 'jupiter')).toMatch(/Europa and Ganymede.*19 times.*On Europa.*2,700 times/);
  expect(clock.answer('How far apart are they?', 'jupiter')).toContain('399,000 km');
  expect(clock.answer(why, 'europa', true, 'surface')).toBeUndefined();
  clock.revisit('io');
  expect(clock.answer(why, 'jupiter')).toContain('still being placed');
  frame(clock, [0, 0, 90]);
  expect(clock.answer(why, 'jupiter')).toMatch(/Io and Europa.*19.2 times.*On Io/);
  clock.release();
  expect(clock.answer(why, 'jupiter')).toBeUndefined();
  expect(clock.answer('How far apart are they?', 'jupiter')).toBeUndefined();
});

it('samples mutual acceleration only for the selected pair at the last rendered angle', () => {
  const clock = new ResonanceClock();
  const ask = () => clock.answer('How much are they accelerating?', 'jupiter', false, 'orbit', 'io-europa');
  frame(clock, [0, 0, 180]);
  expect(ask()).toMatch(/Io accelerates toward Europa at about 0.052 .*Europa accelerates toward Io at about 0.096 /);
  frame(clock, [0, 180, 0]);
  expect(ask()).toContain('0.0027 millimeters');
  expect(clock.answer('How much are they accelerating?')).toBeUndefined();
  clock.advance(0.25);
  expect(ask()).toContain('still being placed');
});
