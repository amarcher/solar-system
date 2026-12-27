import { expect, it } from 'vitest';
import { Vector2, Vector3 } from 'three';
import { photoVisitRequest, titanPhotoSite, adjacentPhoto, archive, archiveRequest, landmark, landmarkOffset, panDetail, photoBrief, photoView, pointOut, detailSpan } from './photoView';

function ready(id: string) {
  const view = photoView(id, new Vector3(), new Vector3(0,0,-1))!;
  view.status = 'ready';
  return view;
}

it('keeps named telescope requests separate from news and requires a matching instrument', () => {
  expect(archiveRequest('Stella, could we open the telescope archive?')).toBe('orion');
  expect(archiveRequest('Show us the Hubble image of the Orion Nebula')).toBe('orion');
  expect(archiveRequest('Show me the Roman mosaic of the Galactic center')).toBe('galactic-center');
  expect(archiveRequest('Show me the Roman image of the Orion Nebula')).toBe('roman-orion');
  expect(photoBrief(ready('roman-orion'))).not.toMatch(/Sagittarius|black hole/);
  for (const message of ['What is the Orion Nebula?', 'Show me the Roman image of the Northern Coalsack',
    'Show me the image', 'Never open the telescope archive', 'Next photo', 'Open the latest Roman news'])
    expect(archiveRequest(message)).toBeUndefined();
  const orion = ready('orion');
  expect(archiveRequest('Previous photo', orion)).toBe('roman-orion');
  expect(photoBrief(orion)).toContain('Archive photograph');
  expect(photoBrief(orion)).not.toMatch(/Sagittarius|back to the story/);
});

it('cycles through the same plates in either direction and keeps identified subjects inside the zoom', () => {
  for (const id of archive) {
    const view = ready(id);
    expect(adjacentPhoto(ready(adjacentPhoto(view, 1)), -1)).toBe(id);
    const label = landmark(view);
    if (id === 'orion' || id === 'roman-orion') {
      expect(label).toBeUndefined();
      continue;
    }
    const marked = pointOut(view, 'Find ' + label)!;
    expect(marked.marker).toContain('gold ring');
    expect(marked.detail!.toArray().every(v => v >= 1/6 && v <= 5/6)).toBe(true);
    expect(pointOut(marked, 'Zoom out')?.marker).toBeUndefined();
  }
});

it('pans relative to the initial grab and stops at the edges', () => {
  const center = new Vector2(.5,.5);
  const start = new Vector2(.1,.3);
  expect(panDetail(center, start, new Vector2(.4,.6)).x).toBeCloseTo(.4);
  expect(panDetail(center,start,start).toArray()).toEqual([.5,.5]);
  expect(panDetail(new Vector2(.18,.8), start, new Vector2(1,0)).toArray()).toEqual([1/6,5/6]);
});

it('keeps the two Titan observations independent of sky targets and news', () => {
  const radar = ready('polar');
  expect(archiveRequest('Show me Cassini radar')).toBe('polar');
  expect(archiveRequest('Show me Cassini’s glint')).toBe('vims');
  expect(archiveRequest('Show me Kraken Mare on the map')).toBe('kraken');
  expect(archiveRequest('Show me Kraken Mare')).toBeUndefined();
  expect(archiveRequest('Where is the Sun?')).toBeUndefined();
  expect(archiveRequest('Never show me Cassini radar')).toBeUndefined();
  expect(archiveRequest('Next photo', radar)).toBe('vims');
  expect(photoBrief(radar)).toContain('false color');
  expect(photoBrief(radar)).not.toMatch(/telescope|Sagittarius/);
  expect(pointOut(radar,'Find the glint')).toBeUndefined();
  let current = radar;
  for (const sea of ['Kraken Mare','Ligeia Mare','Punga Mare']) {
    expect(landmark(current)).toBe(sea);
    current = pointOut(current, 'Find ' + sea)!;
    expect(photoBrief(current)).toContain('gold ring marks ' + sea);
    expect(current.detail!.toArray().every(v => v>=1/6 && v<=5/6)).toBe(true);
  }
  expect(landmark(current)).toBe('Kraken Mare');
  const vims = ready(adjacentPhoto(current,1));
  expect(pointOut(vims,'Find Kraken Mare')).toBeUndefined();
  expect(pointOut(vims,'Zoom in')?.marker).toContain('saturated');
  expect(photoBrief({...vims,status:'failed'})).not.toContain('40 degrees');
  expect(pointOut({...vims,status:'loading'},'Zoom in')).toBeUndefined();
});

it('can move between the two Roman details without confusing the cluster with the Galactic center', () => {
  const view = ready('abell-3128');
  expect(photoBrief(view)).not.toMatch(/Sagittarius|black hole/);
  expect(pointOut(view, 'Find the black hole')).toBeUndefined();
  const lens = pointOut(view, 'Find the blue arc')!;
  expect(landmark(lens)).toBe('Jellyfish galaxy');
  expect(lens.detail!.x).toBeCloseTo(.3702);
  const jelly = pointOut(lens, 'Show me the jellyfish galaxy')!;
  expect(jelly.detail!.y).toBeCloseTo(.6692);
  expect(landmark(jelly)).toBe('Gravitational lens');
  expect(pointOut(jelly, 'Zoom out')!.galaxy).toBeUndefined();
});

it('locates the Dragonfly region and marks Selk above it even at the crop boundary', () => {
  const map = ready('landingMap');
  expect(archiveRequest('Show me where Dragonfly will land')).toBe('landingMap');
  expect(archiveRequest('Will Dragonfly land here?')).toBeUndefined();
  expect(photoBrief(map)).toContain('No precise touchdown point');
  expect(photoBrief({...map, status:'failed'})).not.toContain('purple');
  expect(pointOut(map, 'Show me the glint')).toBeUndefined();
  const dunes = pointOut(map, 'Zoom in')!;
  expect(landmark(dunes)).toBe('Selk Crater');
  const selk = pointOut(dunes, 'Find Selk Crater')!;
  expect(landmark(selk)).toBe('Ahmakiq Undae');
  expect(landmarkOffset(selk.detail!.x, 1/3)).toBe(0);
  expect(landmarkOffset(selk.detail!.y, 1/3)).toBeCloseTo(.278);
  expect(pointOut(selk, 'Zoom out')?.marker).toBeUndefined();
});

it('only visits matching, ready Titan plates on explicit requests', () => {
  const dunes = ready('selk');
  const coast = ready('vims');
  expect(photoVisitRequest(dunes, 'Stella, land there')).toBe('titan');
  expect(photoVisitRequest(coast, 'Fly over Kraken Mare')).toBe('kraken');
  expect(photoVisitRequest(ready('polar'), 'Start the flyover')).toBe('kraken');
  expect(photoVisitRequest(dunes, 'Fly over the sea')).toBeUndefined();
  expect(photoVisitRequest(coast, 'Land there')).toBeUndefined();
  expect(titanPhotoSite(ready('orion'))).toBeUndefined();
  expect(titanPhotoSite({...dunes, status: 'loading'})).toBeUndefined();
  expect(titanPhotoSite({...coast, status: 'failed'})).toBeUndefined();
  for (const q of ['Do not land there', 'What if we land here?', 'Will Dragonfly land there?'])
    expect(photoVisitRequest(dunes, q)).toBeUndefined();
});

it('maps the original Hubble Jupiter plate into headset UVs without offering a Titan landing', () => {
  const view = ready('opal');
  expect(landmark(view)).toBe('Great Red Spot');
  expect(titanPhotoSite(view)).toBeUndefined();
  expect(photoVisitRequest(view, 'Fly over Kraken Mare')).toBeUndefined();
  expect(pointOut(view, 'Find Kraken Mare')).toBeUndefined();
  const selected = pointOut(view, 'Find the Great Red Spot')!;
  expect(selected.detail!.x * 3600).toBeCloseTo(725);
  expect((1-selected.detail!.y) * 1800).toBeCloseTo(1128);
  expect(photoBrief(selected)).toContain('Centered on the Great Red Spot');
  expect(photoBrief(selected)).not.toContain('paused underneath');
  expect(pointOut(selected,'Show the whole map')?.detail).toBeUndefined();
  expect(photoBrief({...view,status:'failed'})).toContain('failed');
  expect(pointOut({...view,status:'loading'},'Find the Great Red Spot')).toBeUndefined();
});

it('keeps the Roman sequence separate from planetary maps and explains the right way back', () => {
  const view = ready('beta-carinae');
  view.playback = 'last';
  expect(photoBrief(view)).toContain('Holding the last frame');
  expect(photoBrief(view)).toContain('back to the model');
  expect(titanPhotoSite(view)).toBeUndefined();
  expect(landmark(view)).toBeUndefined();
  expect(archiveRequest('next photo', view)).toBeUndefined();
});

it('keeps a single route position across the radar and relief comparison', async () => {
  const {coastView} = await import('./cassini');
  const map = ready('kraken');
  expect(archiveRequest('Tilt the map', map)).toBe('aerial');
  const raised = ready('aerial');
  expect(photoBrief(raised)).toContain('imagined');
  expect(archiveRequest('Follow the coast', raised)).toBe('survey');
  const survey = ready('survey');
  expect(archiveRequest('Pause here', survey)).toBe('aerial');
  expect(archiveRequest('Show the radar', survey)).toBe('coast');
  const route = survey.coast!;
  route.clock.value = 12;
  const radar = coastView('coast', route);
  expect(radar.route).toBe(true);
  expect(coastView('survey', radar).clock.value).toBe(12);
  expect(archiveRequest('Zoom out', ready('coast'))).toBe('kraken');
  expect(archiveRequest('Tilt the map', ready('opal'))).toBeUndefined();
});

it('follows the DISR mosaics without suggesting a simulated landing or live weather', () => {
  expect(archiveRequest('Can we see the Huygens descent?')).toBe('huygens-descent');
  const high = ready('huygens-descent');
  const low = ready('huygens-low');
  expect(archiveRequest('Go lower', high)).toBe('huygens-low');
  expect(archiveRequest('Show me the touchdown photo', low)).toBe('huygens');
  expect(photoBrief(high)).toContain('PIA06438');
  expect(photoBrief(low)).toContain('PIA06439');
  for (const view of [high,low]) {
    expect(titanPhotoSite(view)).toBeUndefined();
    expect(landmark(view)).toBeUndefined();
    expect(photoVisitRequest(view,'Land there')).toBeUndefined();
    expect(photoBrief({...view,status:'failed'})).toContain('unavailable');
    expect(photoBrief({...view,status:'loading'})).not.toContain('ground track');
  }
});

it('keeps the Huygens landing photograph separate from both illustrated destinations', () => {
  const view = ready('huygens');
  expect(archiveRequest('Show me the Huygens photo')).toBe('huygens');
  const pair=pointOut(view,'Compare the pebbles')!;
  expect(pair.pebbles).toBe(true);
  expect(photoBrief(pair)).toContain('life-size');
  expect(pointOut(pair,'Back to the photo')?.pebbles).toBe(false);
  expect(photoBrief(view)).toContain('different site');
  expect(landmark(view)).toBeUndefined();
  expect(titanPhotoSite(view)).toBeUndefined();
  expect(photoVisitRequest(view, 'Land here')).toBeUndefined();
  expect(pointOut(view, 'Zoom in')?.detail).toBeDefined();
  expect(pointOut(view, 'Find Kraken Mare')).toBeUndefined();
});

it.each(['JRM207', 'JRM173', 'JRM168'])('opens %s without Titan destinations or unrelated archive commands', code => {
  const view = ready(code);
  expect(photoBrief(view)).toContain('separate observation');
  expect(titanPhotoSite(view)).toBeUndefined();
  expect(photoVisitRequest(view, 'land there')).toBeUndefined();
  expect(landmark(view)).toBeUndefined();
  expect(archiveRequest('Next photo', view)).toBeUndefined();
  const detail = pointOut(view, 'Zoom in')!;
  expect(detail.detail!.x > .5).toBe(code !== 'JRM168');
  expect(pointOut(detail, 'Show the full image')?.detail).toBeUndefined();
  expect(photoBrief({...view,status:'failed'})).not.toContain('full image');
});

it('keeps the Vid Flumina radar image separate from the Kraken flight site', () => {
  expect(archiveRequest('Show me Vid Flumina')).toBe('canyons');
  const view = ready('canyons');
  expect(photoBrief(view)).toContain('Ligeia Mare');
  expect(landmark(view)).toBeUndefined();
  expect(titanPhotoSite(view)).toBeUndefined();
  expect(pointOut(view, 'Zoom in')?.detail).toEqual(new Vector2(.3, .72));
});

it('keeps the VISIONS crop when changing wavelengths and handles missing layers', () => {
  const view = ready('escapade');
  expect(landmark(view)).toBeUndefined();
  expect(titanPhotoSite(view)).toBeUndefined();
  expect(adjacentPhoto(view, 1)).toBe('escapade');
  expect(archiveRequest('Next photo', view)).toBeUndefined();
  expect(photoBrief({...view,status:'failed'})).toContain('unavailable');
  expect(photoBrief({...view,status:'loading'})).toContain('Loading both');
  const detail = pointOut(view, 'Zoom in')!;
  const infrared = pointOut(detail, 'Show me infrared')!;
  expect(infrared.divider).toEqual(ready('escapade-ir').divider);
  expect(photoBrief(infrared)).toContain('Thermal infrared.');
  const visible = pointOut(infrared, 'Show me visible light')!;
  expect(visible.divider).toEqual(ready('escapade-visible').divider);
  expect(visible.detail).toEqual(detail.detail);
  expect(pointOut(visible, 'Compare both')!.divider).toEqual({value:.5});
  expect(pointOut(visible, 'Show me 2000')).toBeUndefined();
});

it('keeps the Terra crop registered across year switches without offering a Titan landing', () => {
  const view = ready('terra');
  expect(titanPhotoSite(view)).toBeUndefined();
  expect(landmark(view)).toBeUndefined();
  const enlarged = pointOut(view, 'Zoom in')!;
  expect(enlarged.detail).toBeDefined();
  const earlier = pointOut(enlarged, 'Show me 2000')!;
  expect(photoBrief(earlier)).toContain('Only 2000');
  const later = pointOut(earlier, 'Show me 2026')!;
  expect(photoBrief(later)).toContain('Only 2026');
  expect(pointOut(later, 'Compare both')!.detail).toEqual(enlarged.detail);
  expect(pointOut(later, 'Why are the clouds different?')).toBeUndefined();
});

it('compares wavelengths from the same Clipper scan without changing the selected terrain', () => {
  const view = ready('clipper-earth');
  const crop = pointOut(view, 'Zoom in')!;
  const warm = pointOut(crop, 'Show me the atmosphere')!;
  expect(photoBrief(warm)).toContain('Only the longer wavelength');
  const land = pointOut(warm, 'Show me South America')!;
  expect(photoBrief(land)).toContain('Only the two-band view');
  expect(pointOut(land, 'Compare both views')?.detail).toEqual(crop.detail);
  expect(pointOut(land, 'Show me 2026')).toBeUndefined();
  expect(landmark(view)).toBeUndefined();
  expect(titanPhotoSite(view)).toBeUndefined();
  expect(photoBrief({...view, status:'failed'})).toContain('unavailable');
});

it('moves across Curiosity’s finite photograph with reduced motion and lets a drag interrupt the tour', () => {
  const view = ready('curiosity');
  expect(titanPhotoSite(view)).toBeUndefined();
  expect(landmark(view)).toBeUndefined();
  expect(archiveRequest('Next photo',view)).toBeUndefined();
  const rover = view.rover!;
  const start = rover.pose;
  rover.go('valley',false);
  rover.advance(.05);
  expect(rover.pose.x).toBeGreaterThan(start.x);
  expect(rover.pose.x).toBeLessThan(1074);
  rover.press(new Vector2(.5,.5));
  rover.drag(new Vector2(.2,.5));
  const dragged = rover.pose;
  for(let i=0;i<60;i++)rover.advance(.05);
  expect(rover.pose).toEqual(dragged);
  rover.go('cordillera',true);
  expect(rover.pose.x).toBe(1314);
  rover.report(rover.pose,false);
  expect(photoBrief(view)).toContain('toward Cordillera');
  rover.go('home',true);
  expect(rover.pose).toEqual(start);
  rover.report(rover.pose,true);
  expect(photoBrief(view)).toContain('failed to load');
});

it('keeps Earth motion separate from panning the source plate', () => {
  const view = ready('earth-storm');
  expect(view.earth?.value).toBe(1);
  expect(landmark(view)).toBeUndefined();
  expect(photoBrief(view)).toContain('Apollo 17');
  const over = pointOut(view, 'Slide Earth over the storm')!;
  expect(over.earth?.value).toBe(0);
  expect(over.detail).toBeUndefined();
  expect(pointOut(over, 'Move Earth back')?.earth?.value).toBe(1);
  expect(pointOut(over, 'Zoom in')).toBeUndefined();
  expect(photoBrief({...over,status:'failed'})).toContain('failed');
});

it('inspects both Galileo plumes in the same plate and returns to the full composite', () => {
  const full = ready('PIA00703');
  const lower = pointOut(full, 'Show me the shadow')!;
  const upper = pointOut(lower, 'Show me Pillan')!;
  expect(upper.image).toBe(full.image);
  expect(lower.detail!.y).toBeCloseTo(.335);
  expect(upper.detail!.y).toBeCloseTo(.674);
  expect(photoBrief(lower)).toContain('Prometheus and its shadow are enlarged');
  expect(photoBrief(upper)).toContain('Pillan is enlarged');
  expect(pointOut(upper, 'Show the full image')?.detail).toBeUndefined();
  expect(pointOut(ready('JRM173'), 'Show me Pillan')).toBeUndefined();
});

it('plays the Cassini polar mosaics without crossing into the Titan or Roman archives', () => {
  expect(archiveRequest('Stella, could we see Saturn’s hexagon?')).toBe('hexagon');
  expect(archiveRequest('Why is the hexagon there?')).toBeUndefined();
  const polar = ready('hexagon');
  expect(polar.player).toBeDefined();
  expect(adjacentPhoto(polar, 1)).toBe('hexagon');
  expect(photoBrief(polar)).toContain('Loading');
  polar.playback = 'first';
  expect(photoBrief(polar)).toContain('false-color');
  const close = pointOut(polar, 'Show me the pale storm')!;
  expect(close.detail?.x).toBeCloseTo(.565);
  expect(close.detail?.y).toBeCloseTo(.26);
  expect(photoBrief(close)).toContain('3× crop');
  expect(pointOut(close, 'zoom out')?.detail).toBeUndefined();
  expect(pointOut(close, 'What is that storm?')).toBeUndefined();
  expect(archiveRequest('Next photo', close)).toBeUndefined();
});

it('keeps the STIS composite separate from Jupiter and reports loading failures truthfully', () => {
  const image = ready('ganymede-stis');
  expect(photoBrief(image)).toContain('March 12, 2015');
  expect(photoBrief(image)).toContain('Galileo');
  expect(photoBrief({...image, status:'failed'})).toContain('unavailable');
  expect(photoBrief({...image, status:'loading'})).not.toContain('visible');
  expect(photoBrief(pointOut(image,'Zoom in')!)).toContain('detail is enlarged');
  expect(photoBrief(ready('opal'))).not.toContain('Ganymede');
});

it('keeps the two grids of PIA26525 aligned and stops naming the crop after a pan', () => {
  const view = ready('JRM207');
  const juno = pointOut(view, 'Zoom in')!;
  const voyager = pointOut(juno, 'Show me Voyager’s view')!;
  expect(photoBrief(juno)).toContain('Juno infrared detail');
  expect(photoBrief(voyager)).toContain('Voyager 1 detail');
  expect(juno.detail!.y).toBe(voyager.detail!.y);
  expect((juno.detail!.x - voyager.detail!.x) * 651).toBeCloseTo(251);
  expect(pointOut(voyager, 'Show Juno')!.detail).toEqual(juno.detail);
  expect(pointOut(voyager, 'When did Juno arrive?')).toBeUndefined();
  expect(pointOut(ready('JRM173'), 'Show Voyager 1')).toBeUndefined();
  voyager.detail!.x += .08;
  expect(photoBrief(voyager)).not.toContain('Voyager 1 detail');
});

it('keeps the Selk radar in the landing region and preserves the source coordinates', () => {
  const map = ready('selk');
  expect(archiveRequest('Show me Selk on radar', map)).toBe('selkRadar');
  const radar = ready('selkRadar');
  expect(titanPhotoSite(radar)).toBe('titan');
  expect(landmark(radar)).toBe('Selk Crater');
  expect(archiveRequest('Back to the landing map', radar)).toBe('selk');
  const crater = pointOut(radar, 'Find Selk Crater')!;
  expect(crater.detail).toEqual(new Vector2(.48, .49));
  expect(landmark(crater)).toBe('Linear dunes');
  const dunes = pointOut(crater, 'Show me the dunes')!;
  expect(dunes.detail!.y).toBeCloseTo(.135);
  expect(photoBrief(dunes)).toContain('organic sand');
  expect(photoBrief({...dunes,marker:undefined})).not.toContain('Linear dunes enlarged');
  expect(photoBrief({...dunes,status:'failed'})).not.toContain('organic sand');
});

it('opens Curiosity’s four photographs and keeps a fixed crop on the ridge', () => {
  expect(archiveRequest('Stella, can we watch the blue sunset on Mars?')).toBe('gale-sunset');
  expect(archiveRequest('Show me a Martian sunset')).toBe('gale-sunset');
  expect(archiveRequest('Why are sunsets blue on Mars?')).toBeUndefined();
  expect(archiveRequest('Show me a sunset')).toBeUndefined();
  const mars = ready('gale-sunset');
  expect(mars.player).toBeDefined();
  expect(adjacentPhoto(mars, 1)).toBe('gale-sunset');
  expect(photoBrief(mars)).toContain('Loading');
  mars.playback = 'last';
  const close = pointOut(mars,'Show me the blue glow')!;
  expect(close.detail?.x).toBeCloseTo(.346);
  expect(close.detail?.y).toBeCloseTo(.447);
  expect(photoBrief(close)).toContain('Holding the last frame');
  expect(pointOut(close,'zoom out')?.detail).toBeUndefined();
});

it('isolates Odyssey from Titan navigation and converts image fractions to texture coordinates', () => {
  expect(archiveRequest('Stella, show me Odyssey’s last images')).toBe('odyssey');
  const view = ready('odyssey');
  expect(titanPhotoSite(view)).toBeUndefined();
  expect(landmark(view)).toBe('Mount Sharp');
  expect(photoBrief(view)).toContain('outside the frame');
  const peak = pointOut(view, 'Find Mount Sharp')!;
  expect(peak.detail?.x).toBeCloseTo(.434);
  expect(peak.detail?.y).toBeCloseTo(.175);
  expect(pointOut(peak,'Show the full image')!.detail).toBeUndefined();
  expect(pointOut(peak,'Where is Curiosity?')).toBeUndefined();
  expect(pointOut(view,'Show the dunes')!.detail?.x).toBeGreaterThan(.8);
  expect(archiveRequest('Show the dunes')).not.toBe('odyssey');
});

it('finds Armstrong in Aldrin’s visor and only describes a centered reflection while it stays there', () => {
  const view = ready('apollo11');
  expect(archiveRequest('Can we see the Apollo 11 photo?')).toBe('apollo11');
  expect(archiveRequest('When was Apollo 11?')).toBeUndefined();
  expect(archiveRequest('Find Neil Armstrong')).toBeUndefined();
  expect(photoBrief({...view,status:'failed'})).toContain('could not load');
  expect(pointOut(view, 'Do not zoom in')).toBeUndefined();
  const visor = pointOut(view, 'Where is Neil Armstrong?')!;
  expect(detailSpan(visor)).toBeCloseTo(1/7);
  expect(visor.detail!.y).toBeCloseTo(1-445/5067);
  expect(photoBrief(visor)).toContain('Centered on the visor');
  expect(photoBrief({...visor,detail:new Vector2(.3,.4)})).toContain('framed a crop');
  expect(pointOut(visor, 'full photo')?.detail).toBeUndefined();
});

it('opens Haumea as artwork and confines layer commands to the cutaway', () => {
  expect(archiveRequest('Stella, show me inside Haumea')).toBe('haumea');
  expect(archiveRequest('Find the core')).not.toBe('haumea');
  const view = ready('haumea');
  expect(photoBrief(view)).toContain('Artist’s concept');
  expect(photoBrief(view)).toContain('uncertain');
  const ice = pointOut(view,'Show me the icy mantle')!;
  expect(ice.detail?.toArray()).toEqual([.224,1-.404]);
  expect(photoBrief(ice)).toContain('Possible icy mantle');
  expect(pointOut(ice,'Zoom out')?.detail).toBeUndefined();
  expect(pointOut(view,'Find Mount Sharp')).toBeUndefined();
  view.status = 'failed';
  expect(photoBrief(view)).toContain('unavailable');
  expect(pointOut(view,'Find the core')).toBeUndefined();
});

it('uses the same lunar horizon in stereo and returns to the full Earthset image', () => {
  expect(archiveRequest('Show me Earthset')).toBe('earthset');
  const view = ready('earthset');
  expect(photoBrief(view)).toContain('6 April 2026');
  const horizon = pointOut(view,'Find the lunar horizon')!;
  expect(horizon.detail?.toArray()).toEqual([.627,1-.63]);
  expect(photoBrief(horizon)).toContain('Lunar horizon');
  expect(pointOut(horizon,'Full photo')?.detail).toBeUndefined();
  view.status = 'failed';
  expect(photoBrief(view)).toContain('unavailable');
  expect(pointOut(view,'Show the craters')).toBeUndefined();
});

it('keeps Curiosity’s selfie separate from the Mastcam panorama and other worlds', () => {
  expect(archiveRequest('Stella, show me Curiosity’s selfie')).toBe('curiosity-selfie');
  expect(archiveRequest('Show me the selfie')).not.toBe('curiosity-selfie');
  const view = ready('curiosity-selfie');
  expect(titanPhotoSite(view)).toBeUndefined();
  expect(landmark(view)).toBeUndefined();
  expect(photoBrief(view)).toContain('December 11, 2026');
  expect(adjacentPhoto(view, 1)).toBe('curiosity-selfie');
  const mast = pointOut(view, 'Find the mast')!;
  expect(mast.detail?.y).toBeCloseTo(.752);
  expect(photoBrief(mast)).toContain('Camera mast');
  expect(pointOut(mast, 'Zoom out')!.detail).toBeUndefined();
  expect(pointOut(view, 'Find Cordillera')!.detail?.x).toBeLessThan(.25);
  expect(pointOut(view, 'Show the front wheel')!.detail?.y).toBeLessThan(.35);
  expect(pointOut(view, 'Find the crater rim')!.detail?.x).toBeGreaterThan(.6);
  expect(pointOut(view, 'Don’t show the wheel')).toBeUndefined();
});

it('never routes another sea or an unready plate to Kraken Mare', () => {
  const radar = ready('polar');
  expect(photoVisitRequest(radar, 'Take me there')).toBe('kraken');
  expect(photoVisitRequest({ ...radar, status: 'loading' }, 'Take me there')).toBeUndefined();
  for (const name of ['Ligeia Mare', 'Punga Mare']) {
    const selected = pointOut(radar, 'Find ' + name)!;
    expect(selected.feature).toBe(name);
    expect(photoVisitRequest(selected, 'Take me there')).toBeUndefined();
    expect(titanPhotoSite(selected)).toBeUndefined();
  }
});
