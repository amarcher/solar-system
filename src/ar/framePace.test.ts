import { it, expect } from 'vitest';
import { framePace } from './framePace';

it('drops interrupted intervals but reports a long visible frame and respects its limit',()=>{
  const pace=framePace('Europa flight',1);
  pace.sample(10,true,72);
  for(let i=0;i<200;i++)pace.sample(.012,true,72);
  pace.interrupt();
  expect(pace.sample(18,true,72)).toBeUndefined();
  pace.sample(1.25,true,72);
  for(let i=0;i<374;i++)pace.sample(.01,true,72);
  const report=pace.sample(.02,true,72);
  expect(report).toContain('1250 ms, 1 over 50 ms');
  expect(pace.sample(5,true,72)).toBeUndefined();
});

it('begins a fresh window when visibility returns',()=>{
  const pace=framePace('Launch',2);
  pace.sample(.1,true);
  pace.sample(4,true);
  pace.sample(1,false);
  pace.sample(4,true);
  expect(pace.sample(2,true)).toBeUndefined();
  expect(pace.sample(3,true)).toContain('slowest 3000 ms');
});

it('continues through sustained flight and publishes a late hitch promptly', () => {
  const meter = framePace('Kraken Mare flight');
  meter.sample(0, true, 100);
  // Exact binary fractions keep window boundaries deterministic.
  const fly = (frames: number) => {
    const records = [];
    for (let i = 0; i < frames; i++) {
      const record = meter.sample(1/128, true, 100);
      if (record) records.push(record);
    }
    return records;
  };
  const records = fly(30*128);
  expect(records).toHaveLength(3);
  expect(records[2]).toContain('2560 frames in 20.0 s');
  expect(fly(6*128)).toEqual([]);
  expect(meter.sample(.2, true, 100)).toContain('200 ms, 1 over 50 ms, 1 over 1.5 refresh intervals');
  expect(meter.sample(.1, true, 100)).toBeUndefined();
  expect(fly(5*128)).toHaveLength(1);
});

it('keeps refresh rates separate and reports delays shorter than 50 ms', () => {
  const meter = framePace('Europa hover');
  meter.sample(0, true, 90);
  meter.sample(4, true, 90);
  meter.sample(1, true, 72);
  for (let i = 0; i < 359; i++) expect(meter.sample(1/72, true, 72)).toBeUndefined();
  expect(meter.sample(2/72, true, 72)).toContain('72 Hz, slowest 28 ms, 0 over 50 ms, 1 over 1.5 refresh intervals');
});

it('keeps a missing window visible as a gap without consuming a launch sample', () => {
  const pace = framePace('Launch', 1);
  pace.sample(.01, true, 90);
  pace.sample(.1, true, 90);
  expect(pace.sample(23.389, true, 90)).toBe('Launch XR callback gap 23389 ms');
  for (let i = 0; i < 639; i++) expect(pace.sample(1 / 128, true, 90)).toBeUndefined();
  expect(pace.sample(1 / 128, true, 90)).toContain('128 fps');
});
