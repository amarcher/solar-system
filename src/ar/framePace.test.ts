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
