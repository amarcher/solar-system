import { describe, expect, it, vi } from 'vitest';
import { buildSceneContext, createSceneTools, findRubinAsteroid, parseTimeRate, type SceneVoiceState } from './sceneTools';
function setup() {
  const state: SceneVoiceState = { nav: { level: 'system' }, mode: 'artistic', tides: false, constellations: false, quality: 'auto', missionActive: false, detailsVisible: true, rubin: { visible: false, selectedId: null } };
  const handlers = { onOpenQuasiMoon: vi.fn(), onSetRubin: vi.fn(), onFocusRubin: vi.fn(), onSetTides: vi.fn(), onSetConstellations: vi.fn(), onSetQuality: vi.fn() };
  return { state, handlers, tools: createSceneTools(() => state, () => handlers) };
}
describe('Stella scene tools', () => {
  it('opens the companion illustration in follow view by default and keeps it distinct from missions', () => {
    const { state, handlers, tools } = setup();
    expect(tools.show_earth_companion({})).toContain('/companions/kamo-oalewa');
    expect(handlers.onOpenQuasiMoon).toHaveBeenLastCalledWith('earth');
    expect(tools.show_earth_companion({ view: 'solar-system' })).toContain('Solar system');
    expect(handlers.onOpenQuasiMoon).toHaveBeenLastCalledWith('sun');
    state.quasiMoon = 'sun';
    expect(tools.show_earth_companion({ view: 'solar-system' })).toContain('already open');
    state.nav = { level: 'planet', planetId: 'earth' };
    expect(tools.show_earth_companion({ view: 'solar-system' })).toContain('Opened');
    state.missionActive = true;
    expect(tools.show_earth_companion({})).toContain('Close the mission replay');
    expect(handlers.onOpenQuasiMoon).toHaveBeenCalledTimes(3);
  });

  it('matches Rubin finds by designation, nickname, or headline words', () => {
    expect(findRubinAsteroid('2025 mn45')?.id).toBe('2025-mn45');
    expect(findRubinAsteroid('the speedy spinner')?.id).toBe('2025-mn45');
    expect(findRubinAsteroid("Earth's quasi moon")?.id).toBe('2025-pn7');
    expect(findRubinAsteroid('3I ATLAS')?.id).toBe('c-2025-n1');
    expect(findRubinAsteroid('interstellar visitor')?.id).toBe('c-2025-n1');
    expect(findRubinAsteroid('the comet Rubin found')?.kind).toBe('comet');
    expect(findRubinAsteroid('xyzzy')).toBeUndefined();
  });
  it('gates Rubin tools to Orrery and routes focus with the chosen framing', () => {
    const { state, handlers, tools } = setup();
    expect(tools.show_rubin_finds({ enabled: true })).toContain('Switch to Orrery');
    expect(handlers.onSetRubin).not.toHaveBeenCalled();
    state.mode = 'orrery';
    tools.show_rubin_finds({ enabled: true });
    expect(handlers.onSetRubin).toHaveBeenCalledWith(true);
    expect(tools.focus_rubin_find({ name: 'long-distance traveler', view: 'orbit' })).toContain('whole orbit of 2025 LS2');
    expect(handlers.onFocusRubin).toHaveBeenLastCalledWith('2025-ls2', 'orbit');
    expect(tools.focus_rubin_find({ name: 'nothing like this' })).toContain('No Rubin find matches');
  });

  it('describes the Rubin layer only in Orrery, including the selected find and its caveats', () => {
    const { state } = setup();
    expect(buildSceneContext(state)).not.toContain('Rubin');
    state.mode = 'orrery';
    expect(buildSceneContext(state)).toContain('Rubin Observatory finds layer is off');
    state.rubin = { visible: true, selectedId: '2025-ls2' };
    const context = buildSceneContext(state);
    expect(context).toContain('Selected: 2025 LS2');
    expect(context).toContain('Discovered by Rubin.');
    expect(context).toContain('squeezes distance');
    expect(context).toContain('not a live feed');
    state.rubin = { visible: true, selectedId: '2025-ne552' };
    expect(buildSceneContext(state)).toContain('short stretch of observations');
  });

  it('uses current state, rejects unsupported tides, and never toggles on malformed booleans', () => {
    const { state, handlers, tools } = setup();
    tools.set_earth_tides({ enabled: 'false' });
    expect(handlers.onSetTides).not.toHaveBeenCalled();
    state.mode = 'sky';
    expect(tools.set_earth_tides({ enabled: true })).toContain('unavailable');
    state.mode = 'orrery'; state.missionActive = true;
    expect(tools.set_earth_tides({ enabled: true })).toContain('Close the mission');
    expect(handlers.onSetTides).not.toHaveBeenCalled();
    state.missionActive = false;
    expect(tools.set_earth_tides({ enabled: true })).toContain('combined');
    expect(handlers.onSetTides).toHaveBeenCalledExactlyOnceWith(true);
    state.tides = true;
    tools.set_earth_tides({ enabled: true });
    expect(handlers.onSetTides).toHaveBeenCalledTimes(1);
    tools.set_earth_tides({ enabled: false });
    expect(handlers.onSetTides).toHaveBeenLastCalledWith(false);
  });
  it('restricts constellation lines to supported modes and quality to existing choices', () => {
    const { state, handlers, tools } = setup();
    expect(tools.set_constellation_lines({ enabled: true })).toContain('Orrery and Sky');
    expect(handlers.onSetConstellations).not.toHaveBeenCalled();
    state.mode = 'sky'; tools.set_constellation_lines({ enabled: true });
    expect(handlers.onSetConstellations).toHaveBeenCalledExactlyOnceWith(true);
    tools.set_display_quality({ preference: 'ultra' });
    expect(handlers.onSetQuality).not.toHaveBeenCalled();
    tools.set_display_quality({ preference: 'smooth' });
    expect(handlers.onSetQuality).toHaveBeenCalledExactlyOnceWith('smooth');
  });
  it('describes missing terrain and map limitations without inventing visible detail', () => {
    const { state } = setup();
    state.nav = { level: 'moon', planetId: 'uranus', moonId: 'miranda' };
    expect(buildSceneContext(state)).toContain('Plain gray areas have no imagery');
    expect(buildSceneContext(state)).toContain('Body sizes and local moon offsets stay unchanged');
    state.nav = { level: 'moon', planetId: 'mars', moonId: 'phobos' };
    expect(buildSceneContext(state)).toContain('Credit: Phil Stooke');
    state.nav = { level: 'moon', planetId: 'neptune', moonId: 'nereid' };
    expect(buildSceneContext(state)).toContain('invented, not observed');
    state.nav = { level: 'moon', planetId: 'saturn', moonId: 'unknown' };
    expect(buildSceneContext(state)).toContain('no mapped texture');
  });
  it('reports actual mode, toggle state, and non-forecast limitations', () => {
    const { state } = setup(); state.mode = 'sky'; state.constellations = true;
    let context = buildSceneContext(state);
    expect(context).toContain('guide lines are on'); expect(context).toContain('not a naked-eye');
    expect(context).not.toContain('Focused view spreads');
    state.mode = 'orrery'; state.tides = true; context = buildSceneContext(state);
    expect(context).toContain('Both the Moon and Sun always contribute');
    expect(context).toContain('only tides control'); expect(context).toContain('not a local tide forecast');
    expect(context).toContain('does not simulate tidal friction');
    state.tides = false; expect(buildSceneContext(state)).toContain('overlay is off');
  });
  it('accepts complete finite rates and rejects corrupting inputs', () => {
    for (const value of ['Infinity', Infinity, '86400oops', NaN, '', '1e100', '-2592001', {}, undefined]) expect(parseTimeRate(value)).toBeNull();
    expect(parseTimeRate('1 minute')).toBe(60);
    expect(parseTimeRate('paused')).toBe(0);
    expect(parseTimeRate('-86400')).toBe(-86400);
    expect(parseTimeRate('1 month')).toBe(2592000);
  });
});

it('opens only known immersive scenes and respects availability',()=>{
  const {state,handlers}=setup();
  const onExpedition=vi.fn();
  const tools=createSceneTools(()=>state,()=>({...handlers,onExpedition}));
  tools.explore_scene({scene:'titan'});
  expect(onExpedition).not.toHaveBeenCalled();
  state.canExplore=true;
  tools.explore_scene({scene:'unknown'});
  expect(onExpedition).not.toHaveBeenCalled();
  tools.explore_scene({scene:'titan'});
  tools.explore_scene({scene:'resonance'});
  expect(tools.explore_scene({scene:'eclipse'})).toMatch(/Tycho/);
  expect(onExpedition.mock.calls).toEqual([['titan'],['resonance'],['eclipse']]);
});

it('can open an orbit from a selected world and avoids recursive entry',()=>{
  const {state,handlers}=setup();
  const onExpedition=vi.fn();
  const tools=createSceneTools(()=>state,()=>({...handlers,onExpedition}));
  state.canExplore=true;
  tools.explore_scene({scene:'orbit'});
  expect(onExpedition).not.toHaveBeenCalled();
  state.nav={level:'moon',planetId:'jupiter',moonId:'europa'};
  tools.explore_scene({scene:'orbit'});
  expect(onExpedition).toHaveBeenCalledWith('orbit');
  state.expedition='Europa';
  const onFlightAction = vi.fn(() => 'In the current scene');
  const active = createSceneTools(() => state, () => ({...handlers, onExpedition, onFlightAction}));
  expect(active.explore_scene({scene:'orbit'})).toBe('In the current scene');
  expect(onFlightAction).toHaveBeenLastCalledWith('orbit');
  active.explore_scene({scene:'return-site'});
  expect(onFlightAction).toHaveBeenLastCalledWith('return-site');
  expect(onExpedition).toHaveBeenCalledTimes(1);
});

it('chooses discovery from the selected world or live flight only when available', () => {
  const { state, handlers } = setup();
  const onExpedition = vi.fn();
  const tools = createSceneTools(() => state, () => ({ ...handlers, onExpedition }));
  const discover = () => tools.explore_scene({ scene: 'discover' });
  discover();
  expect(onExpedition).not.toHaveBeenCalled();
  state.canExplore = true;
  state.nav = { level: 'planet', planetId: 'jupiter' };
  expect(discover()).toContain('shadow');
  expect(onExpedition).toHaveBeenLastCalledWith('io-transit');
  state.discovery = 'io-flex';
  expect(discover()).toContain('outline');
  expect(onExpedition).toHaveBeenLastCalledWith('io-flex');
  expect(onExpedition).toHaveBeenCalledTimes(2);
});

it('directs the Titan camera only in available screen views', () => {
  const { state, handlers } = setup();
  const onTitanSpectrum = vi.fn();
  const tools = createSceneTools(() => state, () => ({ ...handlers, onTitanSpectrum }));
  const infrared = () => tools.explore_scene({ scene: 'titan-infrared' });
  expect(infrared()).toContain('Return to Explore');
  state.canExplore = true;
  state.mode = 'sky';
  infrared();
  state.mode = 'orrery';
  state.missionActive = true;
  infrared();
  expect(onTitanSpectrum).not.toHaveBeenCalled();
  state.missionActive = false;
  expect(infrared()).toContain('Wait');
  tools.explore_scene({ scene: 'titan-haze' });
  expect(onTitanSpectrum.mock.calls).toEqual([['infrared'], ['haze']]);
});

it('offers the relevant illustration only at the corresponding world', () => {
  const {state} = setup();
  state.canExplore = true;
  expect(buildSceneContext(state)).toContain('Find Fornax A');
  state.nav = {level:'moon',planetId:'saturn',moonId:'titan'};
  expect(buildSceneContext(state)).toContain('inspect Dragonfly');
  expect(buildSceneContext(state)).not.toContain('influence one another');
  state.nav = {level:'moon',planetId:'jupiter',moonId:'europa'};
  expect(buildSceneContext(state)).toContain('influence one another');
  expect(buildSceneContext(state)).not.toContain('inspect Dragonfly');
  state.expedition = 'In flight';
  expect(buildSceneContext(state)).not.toContain('influence one another');
});
