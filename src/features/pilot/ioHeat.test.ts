import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import {
  brightest,
  brightnessRank,
  catalog,
  ioReadingAnswer,
  ioSurfaceAnswer,
  nextFainter,
  requestedSite,
  sites,
} from './ioHeat';
import { ioNormal, ioSources, linkedSite } from './ioHeat';

it('keeps each JIRAM detection on the rolled USGS Io texture', () => {
  const { positions, intensities } = ioSources();
  expect(new Set(catalog.map((row) => row[0])).size).toBe(266);
  const locate = (id: number) => catalog.findIndex((row) => row[0] === id);
  // Pele sits at the center of the distinctive red ring near 29% across the mosaic.
  const pele = new Vector3().fromArray(positions, 3 * locate(173));
  expect(Math.atan2(pele.z, -pele.x) / (2 * Math.PI)).toBeCloseTo(0.29, 2);
  expect((Math.asin(pele.y) * 180) / Math.PI).toBeCloseTo(-19, 3);
  expect(intensities[locate(207)]).toBeGreaterThan(intensities[locate(173)]);
  for (const [i, [, lat, west]] of catalog.entries()) {
    const p = new Vector3().fromArray(positions, i * 3);
    expect(p.length()).toBeCloseTo(1, 5);
    expect(p.distanceTo(ioNormal(sites[i]))).toBeLessThan(1e-7);
    expect((Math.asin(p.y) * 180) / Math.PI).toBeCloseTo(lat, 3);
    expect((360 - (Math.atan2(p.z, -p.x) * 180) / Math.PI) % 360).toBeCloseTo(west, 3);
    expect(intensities[i]).toBeGreaterThan(0);
  }
});

it('resolves named and unnamed observations without guessing', () => {
  expect(requestedSite('Show me Loki on Io?')?.code).toBe('JRM207');
  expect(requestedSite('Where is Pele?')?.code).toBe('JRM173');
  expect(requestedSite('Find JRM 002')?.name).toBe('JRM002');
  expect(sites.filter((s) => s.name === s.code)).toHaveLength(40);
  expect(requestedSite('Show me Prometheus')).toBeUndefined();
  expect(requestedSite("Don't show me Pele")).toBeUndefined();
});

it('requires a site identifier or an Io-specific request from elsewhere', () => {
  expect(requestedSite('Find Thor', false)).toBeUndefined();
  expect(requestedSite('Find Thor on Io', false)?.code).toBe('JRM094');
  expect(requestedSite('Find Loki Patera', false)?.code).toBe('JRM207');
  expect(requestedSite('Find JRM 2', false)?.code).toBe('JRM002');
  expect(requestedSite('Tell me about Loki Patera', false)).toBeUndefined();
  expect(requestedSite('Do not find Loki Patera', false)).toBeUndefined();
});

it('resolves stable JIRAM IDs independently of the array index', () => {
  for (const site of sites) expect(linkedSite('?jiram=' + site.code)).toBe(site);
  expect(linkedSite('?jiram=190')).toBeUndefined();
  expect(linkedSite('?jiram=JRM999')).toBeUndefined();
});

it('steps down through JIRAM averages without changing vertex IDs or splitting ties', () => {
  expect(brightest.code).toBe('JRM207');
  expect(requestedSite('Show me Io’s brightest hot spot', false)).toBe(brightest);
  const next = requestedSite('Show me the next brightest', true, brightest)!;
  expect(next.name).toBe('Kurdalagon Patera');
  expect(nextFainter(next)?.name).toBe('Uta Patera');
  expect(requestedSite('Take me to the second-brightest volcano on Io', false)).toBe(next);
  for (const site of sites) {
    expect(sites[site.index]).toBe(site);
    expect(brightnessRank(site)).toBe(1 + sites.filter((other) => other.radiance > site.radiance).length);
  }
  expect(requestedSite('Show me the next hottest', true, next)).toBeUndefined();
  expect(requestedSite('Show me the next brightest', true)).toBeUndefined();
  expect(requestedSite('Show me the brightest hot spot', false)).toBeUndefined();
});
it('answers from measured data without turning a question into a command', () => {
  const question = 'Which hot spot is brightest on Io?';
  expect(requestedSite(question, false)).toBeUndefined();
  expect(ioReadingAnswer(question, false)).toContain('46.5 GW/μm');
  expect(ioReadingAnswer('Compare Loki and Pele on Io', false)).toContain('4.1 times');
  expect(ioReadingAnswer('How does this compare to Pele?', true, brightest)).toContain('4.1 times');
  expect(ioReadingAnswer('Is Loki hotter than Pele?', true)).toContain('do not tell us temperature');
  expect(ioReadingAnswer('What is the brightest hot spot?', false)).toBeUndefined();
  expect(ioReadingAnswer('Compare Pele and Loki', false)).toBeUndefined();
  expect(ioReadingAnswer('Compare this and Loki', true)).toBeUndefined();
  expect(ioReadingAnswer('Compare Loki and Prometheus', true)).toBeUndefined();
  expect(ioReadingAnswer('How bright is this one?', true, brightest)).toContain('ranks 1 of 266');
});


it('offers a causal illustration separately from measured infrared observations', () => {
  for (const question of ['How high is that plume?', 'Is this plume real?', 'What’s that plume?']) {
    expect(ioSurfaceAnswer(question)?.answer).toContain('75 kilometers');
    expect(ioSurfaceAnswer(question)?.answer).toContain('72 kilometers');
  }
  for (const question of ['Why is the plume blue?', 'Why does it look like a fountain?', 'What are those strands?']) {
    const reply = ioSurfaceAnswer(question)?.answer;
    expect(reply).toContain('Tvashtar');
    expect(reply).toContain('imagined');
  }
  expect(ioSurfaceAnswer('How long does a grain stay up?')?.answer).toContain('seconds to watch');
  expect(ioSurfaceAnswer('Why do the grains fall back?')?.answer).toContain('gravity');
  for (const question of ['What powers that plume?', 'Why lava?', 'Why is there lava here?', 'Stella, why is Io volcanic?', 'What powers Io’s volcanoes?']) {
    const result = ioSurfaceAnswer(question);
    expect(result?.scene).toBe('io-flex');
    expect(result?.answer).toContain('Europa and Ganymede');
    expect(result?.answer).toContain('Jupiter');
  }
  for (const question of ['Is this lava real?', 'Is Io erupting right now?', 'Are these cracks real?']) {
    const result = ioSurfaceAnswer(question);
    expect(result?.scene).toBe('io-heat');
    expect(result?.answer).toContain('imagined');
    expect(result?.answer).toContain('Juno');
  }
  for (const other of ['Why is Europa icy?', 'Is there lava on Mars?', 'Show me Io flex', 'Land here'])
    expect(ioSurfaceAnswer(other)).toBeUndefined();
});

it('answers follow-ups about the specific Juno measurement without selecting a new site', () => {
  for (const site of sites) {
    for (const question of ['Why is that spot so bright?', 'How hot is it?', 'Is this erupting now?']) {
      const answer = ioReadingAnswer(question, true, site);
      expect(answer).toContain(site.name);
      expect(answer).toContain(site.radiance.toPrecision(3) + ' GW/μm');
      expect(requestedSite(question, true, site)).toBeUndefined();
      expect(ioReadingAnswer(question, true)).toBeUndefined();
    }
  }
  expect(ioReadingAnswer('Is it erupting right now?', true, brightest)).toContain('earlier flybys');
  expect(ioReadingAnswer('How hot is Pele?', true, brightest)).toContain('Pele averaged 11.3');
  expect(ioReadingAnswer('How hot is it?', true, brightest)).toContain('alone can’t give us a temperature');
  expect(ioReadingAnswer('Tell me about Prometheus', true, brightest)).toBeUndefined();
  expect(ioReadingAnswer('Tell me about Thor', false)).toBeUndefined();
});

it('distinguishes the sulfur deposit at Pele from the infrared ring at Chors', () => {
  const pele = requestedSite('Find Pele');
  const chors = requestedSite('Find Chors Patera');
  expect(ioReadingAnswer('What made that red ring?', true, pele)).toContain('sulfur');
  expect(ioReadingAnswer('What made that red ring?', true, chors)).toBeUndefined();
  expect(ioReadingAnswer('Tell me about this one', true, chors)).toContain('exposed lava');
  expect(ioReadingAnswer('Tell me about Loki Patera', false)).toContain('islands');
  expect(ioReadingAnswer('What is that?', true, requestedSite('Find JRM002'))).toContain('JRM002 averaged');
});
