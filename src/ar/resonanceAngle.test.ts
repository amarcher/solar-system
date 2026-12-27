import { expect, it } from 'vitest';
import { Euler, Quaternion, Vector3 } from 'three';
import { frameOrbits, orbitAngleRequest, orbitTurn } from './resonanceAngle';

it('sets the opening relative to a tracked visitor at any bearing, including face-on', () => {
  const head = new Vector3(2,1.5,-3);
  const tilt = 3.13;
  const pole = new Vector3(0,1,0).applyAxisAngle(new Vector3(0,0,1),tilt*Math.PI/180);
  for (const yaw of [-2,0,1.5,Math.PI]) {
    const anchor = new Vector3(Math.sin(yaw),-.15,Math.cos(yaw)).add(head);
    const eye = head.clone().sub(anchor).normalize();
    let turn = new Quaternion().setFromEuler(new Euler(.2,yaw,.8));
    for (const [mode,degrees] of [['above',90],['edge',0],['tilt',58],['transit',38]] as const) {
      turn = orbitTurn(turn,head,anchor,tilt,mode);
      expect(Math.abs(pole.clone().applyQuaternion(turn).dot(eye))).toBeCloseTo(Math.sin(degrees*Math.PI/180),8);
    }
  }
});

it('settles in the same place under reduced motion and retains the anchor for deliberate turns', () => {
  const head = new Vector3(0,1.65,0);
  const view = () => ({anchor: new Vector3(0,1.5,-1.6),turn:new Quaternion()});
  const a=view(), b=view();
  const move=frameOrbits(a,head,3.13);
  frameOrbits(b,head,3.13)(0,true);
  expect(move(-.1,false)).toBe(false);
  expect(a).toEqual(view());
  for(let i=0;i<120;i++) move(1/60,false);
  expect(a).toEqual(b);
  expect(a.anchor.distanceTo(head)).toBeCloseTo(1.96);
  a.anchor.set(1,1.5,-.7);
  frameOrbits(a,head,3.13,'above')(0,true);
  expect(a.anchor.toArray()).toEqual([1,1.5,-.7]);
});

it('distinguishes a request to turn the model from a question or a refusal',()=>{
  expect(orbitAngleRequest('Stella, can we see the moons from above?')).toBe('above');
  expect(orbitAngleRequest('Show the orbits edge-on')).toBe('edge');
  expect(orbitAngleRequest('Tilt the orbits')).toBe('tilt');
  expect(orbitAngleRequest('What happens from above?')).toBeUndefined();
  expect(orbitAngleRequest('Do not tilt the orbits')).toBeUndefined();
});
