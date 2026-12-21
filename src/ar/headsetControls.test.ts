import { expect, it } from 'vitest';
import { controlRequest, headsetControls, headsetRows } from './headsetControls';

it('lets a level viewer summon the row and keeps it briefly after looking up', () => {
  const bar = headsetControls();
  bar.show();
  bar.update(0, 3, false, true, false);
  expect(bar.opacity).toBe(1);
  bar.update(0, 1, false, true, false);
  expect(bar.opacity).toBeLessThan(0.03);
  bar.update(-0.31, 0.5, false, true, false);
  expect(bar.opacity).toBeLessThan(0.03);
  bar.update(-0.45, 0.5, false, true, false);
  expect(bar.opacity).toBeGreaterThan(0.99);
  bar.update(-0.36, 10, false, true, false);
  expect(bar.opacity).toBeGreaterThan(0.99);
  bar.update(0, 0.1, false, true, false);
  bar.update(0, 1, false, true, false);
  expect(bar.opacity).toBeGreaterThan(0.99);
  bar.update(0, 1, false, true, false);
  expect(bar.opacity).toBeLessThan(0.03);
});

it('honors dismissal while looking down until the next glance, including in reduced motion', () => {
  const bar = headsetControls();
  bar.update(-0.45, 0.01, true, true, false);
  bar.hide();
  bar.update(-0.42, 0.01, true, true, false);
  expect(bar.opacity).toBe(0);
  bar.update(-0.36, 0.01, true, true, false);
  expect(bar.opacity).toBe(0);
  bar.update(0, 0.01, true, true, false);
  bar.update(-0.25, 0.01, true, true, true);
  expect(bar.opacity).toBe(1);
  bar.hide();
  bar.update(0, 0.01, true, false, false);
  expect(bar.opacity).toBe(1);
});

it('accepts explicit requests only', () => {
  expect(controlRequest('Stella, can you show me the controls?')).toBe('show');
  expect(controlRequest('Bring back the buttons')).toBe('show');
  expect(controlRequest('Hide the toolbar please.')).toBe('hide');
  expect(controlRequest('Don’t hide the toolbar')).toBeUndefined();
  expect(controlRequest('How do you hide the controls?')).toBeUndefined();
});

it('leaves Dragonfly clear while looking down at its skids', () => {
  const bar = headsetControls();
  bar.update(-0.4, 4, true, true, true, true);
  expect(bar.opacity).toBe(0);
  bar.update(-0.62, 0.02, true, true, true, true);
  expect(bar.opacity).toBe(1);
});

it('releases a surface glance when looking at the floating model on return', () => {
  const bar = headsetControls();
  const gaze = -Math.sin(.34);
  bar.update(gaze, 1, false, true, true);
  expect(bar.opacity).toBeGreaterThan(.99);
  bar.show(3);
  bar.update(gaze, 1, false, true, false);
  expect(bar.opacity).toBeGreaterThan(.99);
  bar.update(gaze, 4, false, true, false);
  expect(bar.opacity).toBeLessThan(.03);
  bar.update(-.5, 1, false, true, false);
  expect(bar.opacity).toBeGreaterThan(.99);
});

it('separates automatic arrivals from explicit requests and forgets expansion on idle', () => {
  const bar = headsetControls();
  bar.show();
  bar.update(0, 1, false, true, false);
  expect(bar.expanded).toBe(false);
  bar.expand();
  expect(bar.expanded).toBe(true);
  bar.update(0, 7, false, true, false);
  expect(bar.expanded).toBe(false);
  bar.update(-.5, .3, true, true, false);
  expect(bar.expanded).toBe(true);
  bar.collapse();
  bar.update(-.5, .3, true, true, false);
  expect(bar.expanded).toBe(false);
  bar.update(0, .3, true, true, false);
  bar.update(-.5, .3, true, true, false);
  expect(bar.expanded).toBe(true);
});

it('keeps navigation, playback, microphone and passthrough reachable on a crowded row', () => {
  const buttons = ['home','room','back','gravity','lineup','oval','circle','slow','alignment','passages','stop','exit']
    .map(icon=>({icon,fixed:['room','stop','exit'].includes(icon)}));
  const {primary,secondary} = headsetRows(buttons);
  expect(primary.map(b=>b.icon)).toEqual(['room','back','alignment','stop','exit']);
  expect(new Set([...primary,...secondary])).toEqual(new Set(buttons));
  const small = buttons.slice(-5);
  expect(headsetRows(small)).toEqual({primary:small,secondary:[]});
});

it('keeps the aimed mic available after a glance and still honors hide', () => {
  const bar = headsetControls();
  const lookUp = (aim: boolean) => bar.update(0, 3, true, true, false, false, aim);
  bar.update(-.6, .01, true, true, false);
  lookUp(true);
  lookUp(true);
  expect(bar.opacity).toBe(1);
  lookUp(false);
  expect(bar.opacity).toBe(0);
  bar.show();
  bar.hide();
  lookUp(true);
  expect(bar.opacity).toBe(0);
});

it('keeps the next chapter beside notes, with Back, passthrough, mic and exit available', () => {
  const buttons = ['back','rain','land','stretch','journey','nextPhoto','room','voice','exit']
    .map(icon => ({icon, fixed:['room','exit'].includes(icon)}));
  expect(headsetRows(buttons).primary.map(b=>b.icon))
    .toEqual(['back','journey','nextPhoto','room','voice','exit']);
});

it('keeps both Dragonfly steps next to Back with room and microphone controls', () => {
  const buttons = ['sound','back','previousPhoto','nextPhoto','fly','waves','room','stop','exit']
    .map(icon => ({icon, fixed:['room','stop','exit'].includes(icon)}));
  const {primary} = headsetRows(buttons, true);
  expect(primary.map(b => b.icon)).toEqual(['back','previousPhoto','nextPhoto','room','stop','exit']);
});

it.each([['core','mantle'],['mantle','lens'],['surface','lens'],['core','lens']])(
  'keeps Haumea %s and %s together when voice and space are available',(a,b)=>{
    const buttons=['back',a,b,'info','stella','voice','exit'].map(icon=>({icon,fixed:icon==='exit'}));
    expect(headsetRows(buttons).primary.map(x=>x.icon)).toEqual(['back',a,b,'voice','exit']);
  },
);

it('offers the scene gallery on arrival without expanding the control row',()=>{
  const buttons=['window','photo','play','passages','lap','journey','stella','voice','exit'].map(icon=>({icon,fixed:icon==='exit'}));
  const {primary,secondary}=headsetRows(buttons,false,true);
  expect(primary.map(b=>b.icon)).toEqual(['play','passages','journey','voice','exit']);
  expect(secondary).toHaveLength(4);
});
