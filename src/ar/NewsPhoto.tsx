import { angel } from '../features/atlas/snowAngel';
import { lmc, lmcSpan } from '../features/atlas/lmc';
import { WindTrails } from './WindTrails';
import { MelasRelief } from './MelasRelief';
import { melasPlate, olympusPlate, reliefCaption } from './melasModel';
import { loadMelas } from '../features/pilot/melas';
import { RoverArc } from './RoverArc';
import { fornax, fornaxSpan } from '../features/atlas/fornax';
import {Pebbles} from '../features/dragonfly/Pebbles';
import { gale } from '../features/curiosity/sunset';
import { hexagon } from '../features/rings/hexagon';
import { huygens } from '../features/dragonfly/mission';
import { KrakenRelief } from './KrakenRelief';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { MathUtils, SRGBColorSpace, TextureLoader, type Texture, type Mesh, Vector2 } from 'three';
import { orionPair, romanUv } from '../features/atlas/mosaics';
import { romanOrion } from '../features/atlas/romanOrion';
import { abell } from '../features/atlas/abell';
import { galaxyShader, useGalaxyDetails } from '../features/atlas/GalaxyDetails';
import { blueMarble, stormScale } from '../features/pilot/stormScale';
import { goldPair, clipperPair, terraPair, opal, lokiPanel, detailSpan, landmarkOffset, type PhotoView } from './photoView';
import { createLabelTexture, finish } from './textSprite';

// At headset scale a single compressed credit line can be unreadable.
// Wrap at word boundaries and size the panel from the measured lines.
function creditTexture(text: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  const ctx = canvas.getContext('2d')!;
  const font = '500 40px system-ui, sans-serif';
  ctx.font = font;
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? line + ' ' + word : word;
    if (ctx.measureText(next).width <= canvas.width - 80) line = next;
    else { lines.push(line); line = word; }
  }
  lines.push(line);
  canvas.height = lines.length * 56 + 60;
  ctx.fillStyle = 'rgba(4,9,21,.94)';
  ctx.beginPath();
  ctx.roundRect(0, 0, canvas.width, canvas.height, 30);
  ctx.fill();
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'white';
  lines.forEach((row, i) => ctx.fillText(row, canvas.width / 2, 58 + i * 56));
  return finish(canvas);
}

export function NewsPhoto({ view, report, select, drag, finishRoute, windGrid }: {
  windGrid?: Uint8Array | null;
  view: PhotoView;
  finishRoute: () => void;
  report: (image: PhotoView['image'], status: PhotoView['status'], playback?:PhotoView['playback'],grid?:DataView) => void;
  drag: (point: Vector2) => void;
  select: (point: Vector2) => void;
}) {
  // Both controller rays can hover on a large photograph. Only the
  // pointer that pressed it may drag, even when the other hand is still.
  const owner = useRef<number | undefined>(undefined);
  const pointer = {
    onPointerDown(e: {pointerId:number; uv?:Vector2; stopPropagation:()=>void}) {
      e.stopPropagation();
      if (!e.uv) return;
      owner.current = e.pointerId;
      select(e.uv.clone());
    },
    onPointerMove(e: {pointerId:number; uv?:Vector2}) {
      if (e.uv && e.pointerId === owner.current) drag(e.uv);
    },
  };
  const [map, setMap] = useState<Texture>();
  const [later, setLater] = useState<Texture>();
  const split = useRef({value:.5});
  const image = view.image;
  const earth = useRef<Mesh>(null);
  const comparison = !!view.earth;
  const slide = useRef(view.earth?.value ?? 1);
  const reduced = useReducedMotion();
  const polar = image === hexagon;
  const approach = 'instrument' in image && image.instrument === 'disr-descent' ? image : undefined;
  const frame = image === huygens ? huygens.frame : undefined;
  const details = useGalaxyDetails(image, view.status === 'ready');
  const clipper = image === clipperPair;
  const gold = image === goldPair;
  const panel = lokiPanel(view);
  const caption = panel === 'juno' ? 'Loki · Juno infrared'
    : panel === 'voyager' ? 'Loki · Voyager 1'
    : image === orionPair
    ? view.divider?.value === 0 ? 'Orion · Roman' : view.divider?.value === 1 ? 'Orion · Hubble' : image.label
    : gold
    ? view.divider?.value === 0 ? 'Gold · Visible' : view.divider?.value === 1 ? 'Gold · Infrared' : image.label
    : clipper
    ? view.divider?.value === 0 ? 'Longer wavelength' : view.divider?.value === 1 ? 'Two bands' : image.label
    : view.divider?.value === 0 ? 'Terra · 2026' : view.divider?.value === 1 ? 'Terra · 2000' : image.label;
  const text = view.relief ? view.status === 'failed' ? 'Terrain unavailable' : reliefCaption(view.relief) : view.status === 'failed' ? 'Image unavailable' : view.coast && view.coast.mode !== 'coast' ? 'Kraken · Imagined relief' : comparison && view.winds !== 'off' ? windGrid === null ? 'Wind unavailable' : 'Wind model · 2019' : image === angel ? 'S106 · Hubble · NASA & ESA' : caption;
  const attribution = useMemo(() => creditTexture(image === huygens
    ? 'Huygens landed outside Dragonfly’s planned landing region. ' + image.credit
    : image.credit), [image]);
  useEffect(() => () => attribution.dispose(), [attribution]);
  const credit = useMemo(() => createLabelTexture(text, { wide: true }), [text]);
  useEffect(() => () => credit.dispose(), [credit]);
  const player=view.player;
  const loadedGrid=view.relief?.grid;
  useEffect(() => {
    if(player) return player.attach(setMap, playback=>report(image,playback==='failed'?'failed':'ready',playback));
    let live = true;
    if (image === melasPlate || image === olympusPlate) {
      if (loadedGrid) return;
      loadMelas(image === olympusPlate ? 'olympus' : 'melas').then(grid=>{ if(live) report(image,'ready',undefined,grid); },
        ()=>{ if(live) report(image,'failed'); });
      return ()=>{live=false;};
    }
    const loader = new TextureLoader();
    if (image === orionPair || image === terraPair || image === goldPair || comparison) {
      // Publish a comparison only after both registered layers arrive.
      const first = loader.loadAsync(image.src);
      const last = loader.loadAsync(image === orionPair ? romanOrion.src : image === terraPair || image === goldPair ? image.later : blueMarble.src);
      Promise.all([first, last]).then(([a,b]) => {
        if (!live) return;
        a.colorSpace = b.colorSpace = SRGBColorSpace;
        setMap(a);
        if (comparison) {
          b.repeat.setScalar(blueMarble.span);
          b.offset.setScalar((1 - blueMarble.span) / 2);
        }
        setLater(b);
        report(image, 'ready');
      }, () => { if (live) report(image, 'failed'); });
      return () => {
        live = false;
        for (const layer of [first,last]) void layer.then(t => t.dispose(), () => {});
      };
    }
    const texture = loader.load(image.src, () => {
      if (!live) return;
      texture.colorSpace = SRGBColorSpace;
      setMap(texture);
      report(image, 'ready');
    }, undefined, () => { if (live) report(image, 'failed'); });
    return () => { live = false; texture.dispose(); };
  }, [image, player, report, comparison, loadedGrid]);

  const height = image === abell ? 1.16 : frame || polar || image === gale ? 1.30 : 1.51;
  const creditHeight = 1.28 * attribution.image.height / attribution.image.width;
  const width = clipper || gold ? height : frame ? height*frame.width/frame.height : image === gale ? height*gale.aspect : player ? height : map?.image instanceof HTMLImageElement ? height * map.image.width / map.image.height : 1;
  const scale = comparison ? stormScale(width, height) : undefined;

  // Magnify at the chosen UV without changing either eye's projection.
  // Clamp the crop at the plate boundary so every pixel remains real.
  useFrame((_, dt) => {
    if (!map || view.rover) return;
    if (view.earth && scale) {
      map.repeat.set(width / scale.mapWidth, height / scale.mapHeight);
      map.offset.set(-scale.left / scale.mapWidth, 1 + (scale.top - height) / scale.mapHeight);
      const { value, direct } = view.earth;
      slide.current = direct || reduced || Math.abs(value - slide.current) < 0.0005
        ? value : MathUtils.damp(slide.current, value, 19, dt);
      if (earth.current) earth.current.position.x = (slide.current - 0.5) * scale.travel;
      return;
    }
    if (view.divider) split.current.value = view.divider.value;
    const span = detailSpan(view);
    map.repeat.setScalar(span);
    map.offset.set(0, 0);
    if (view.detail) map.offset.copy(view.detail).subScalar(span / 2).clampScalar(0, 1 - span);
    if (image === fornax || image === lmc) {
      const crop = image === lmc ? lmcSpan : fornaxSpan;
      const margin=(1-crop)/2;
      map.repeat.setScalar(span*crop);
      map.offset.multiplyScalar(crop).addScalar(margin);
    }
    if (frame) {
      const sx=frame.width/frame.fullWidth, sy=frame.height/frame.fullHeight;
      map.repeat.set(span*sx,span*sy);
      map.offset.set(frame.x/frame.fullWidth+map.offset.x*sx,
        1-(frame.y+frame.height)/frame.fullHeight+map.offset.y*sy);
    }
  });

  return <group position={view.anchor} rotation-y={view.yaw}>
    {view.pebbles && <group position={[.17,-.035,.75]} rotation-y={-.2}><Pebbles/></group>}
    <group position-x={view.pebbles?-.37:0}>
    {view.relief?.grid && <MelasRelief view={{...view.relief,grid:view.relief.grid}} press={select}/>}
    {map && view.coast && <KrakenRelief map={map} coast={view.coast} press={()=>select(new Vector2(.5,.5))} finish={finishRoute}/>}
    {map && view.rover && <RoverArc view={view.rover} preview={map} pointer={pointer}/>}
    {map && !view.rover && !view.coast && <mesh name="Telescope photograph" {...pointer}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={map} toneMapped={false}
        customProgramCacheKey={() => polar ? 'saturn-pole' : image === orionPair ? 'orion-comparison' : gold ? 'gold-comparison' : clipper ? 'clipper-comparison' : later && !comparison ? 'terra-comparison' : details ? image.src : 'photo'}
        onBeforeCompile={shader => {
          if (polar) {
            // Only mask the unused corners of Cassini's circular projection.
            shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
              'if (distance(vMapUv,vec2(.5))>.5) discard;\n#include <map_fragment>');
          } else if (clipper || (later && !comparison)) {
            shader.uniforms.terraLater = {value:later ?? map};
            shader.uniforms.terraSplit = split.current;
            // Compare the same image UV on each side. The divider uses
            // the plane coordinate so it stays fixed when panning a crop.
            shader.vertexShader = 'varying float plateX;\n' + shader.vertexShader.replace(
              '#include <uv_vertex>', '#include <uv_vertex>\nplateX = uv.x;'
            );
            shader.fragmentShader = (image === orionPair ? romanUv : '') + 'varying float plateX; uniform sampler2D terraLater; uniform float terraSplit;\n' +
              shader.fragmentShader.replace('#include <map_fragment>', `
                ${image === orionPair ? `
                  #include <map_fragment>
                  vec3 recent = texture2D(terraLater, romanUv(vMapUv)).rgb;
                ` : gold ? `
                  // VISIONS. Match the measured limb crops in ClipperEarth.css.
                  // Texture coordinates start at the bottom of each full frame.
                  // Leave black on the night side, but expose the sky beyond the limb.
                  if (distance(vMapUv,vec2(.5)) > .456) discard;
                  vec2 offset = (vMapUv - .5) / .45;
                  vec2 thermal = (vec2(746., 1705.-717.) + offset*254.) / vec2(2160.,1705.);
                  vec2 visible = (vec2(535., 1999.-830.) + offset*364.) / vec2(2000.,1999.);
                  diffuseColor.rgb = texture2D(map,thermal).rgb;
                  vec3 recent = texture2D(terraLater,visible).rgb;
                ` : clipper ? `
                  // Match ClipperEarth.css. Register the two square crops
                  // of PIA26821 about the lower limb of the right disk.
                  // Leave the background visible outside the black margin.
                  if (distance(vMapUv,vec2(.5,.505))>.45) discard;
                  vec2 leftUV = vec2(vMapUv.x*.5, (vMapUv.y+.0625)/1.125);
                  vec2 pivot = vec2(.75,.1167);
                  vec2 rightUV = pivot+(leftUV+vec2(.5,0.)-pivot)/1.006;
                  diffuseColor.rgb = texture2D(map,leftUV).rgb;
                  vec3 recent = texture2D(map,rightUV).rgb;
                ` : `
                  #include <map_fragment>
                  vec3 recent = texture2D(terraLater, vMapUv).rgb;
                `}
                float px = max(fwidth(plateX), .0005);
                float line = 1.-smoothstep(px*.55, px*1.6, abs(plateX-terraSplit));
                if (plateX > terraSplit) diffuseColor.rgb = recent;
                if (terraSplit > 0. && terraSplit < 1.)
                  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.,.74,.22), line);
              `);
            return;
          }
          if (!details) return;
          Object.assign(shader.uniforms, details);
          const sample = '#include <map_fragment>';
          shader.fragmentShader = galaxyShader + '\n' + shader.fragmentShader.replace(
            sample, sample + '\ndiffuseColor.rgb = cluster(diffuseColor.rgb, vMapUv);'
          );
        }} />
    </mesh>}
    {scale && later && windGrid && <WindTrails grid={windGrid} moving={view.winds === 'flow' && !reduced} width={width} height={height} />}
    {scale && later && <mesh ref={earth} name="Earth for scale" position-z={.001} raycast={() => {}}>
      <circleGeometry args={[scale.diameter / 2, 128]} />
      <meshBasicMaterial map={later} toneMapped={false} />
    </mesh>}
    {map && approach && !view.detail && <mesh name="Huygens descent marker" raycast={()=>{}}
      position={[width*(approach.x-.5), height*(.5-approach.y),.002]}>
      <ringGeometry args={[approach.radius*width, approach.radius*width+.005,96]}/>
      <meshBasicMaterial color="#ffd48f" toneMapped={false}/>
    </mesh>}
    {map && view.marker && view.detail && <mesh name="Telescope landmark" position={[
      width * landmarkOffset(view.detail.x, detailSpan(view)),
      height * landmarkOffset(view.detail.y, detailSpan(view)), .002,
    ]} raycast={() => {}}>
      <ringGeometry args={image === opal ? [.287, .294, 96] : [.057, .063, 64]} />
      <meshBasicMaterial color="#ffcf75" toneMapped={false} />
    </mesh>}
    {view.credits && <mesh name="Photo attribution" position={frame || polar || image === gale || gold ? [0, (height + creditHeight) / 2 + .04, 0] : view.relief ? [0,.61,.02] : view.rover ? [0, -.32, .17] : view.coast ? [0, .18, .15] : [0, -.42, .004]} raycast={() => {}}>
      <planeGeometry args={[1.28, creditHeight]} />
      <meshBasicMaterial map={attribution} transparent depthWrite={false} toneMapped={false} />
    </mesh>}
    {/* Keep the title above the image, clear of the headset controls.
        Some credit cards occupy that same space while open. */}
    {(!map || !view.rover) && !(view.credits && (frame || polar || image === gale || gold)) &&
      <mesh name="Photo title" position-y={view.relief?.grid ? .45 : map ? (view.coast ? .76 : height / 2 + .075) : 0} raycast={() => {}}>
      <planeGeometry args={[.88, .88 / 6]} />
      <meshBasicMaterial map={credit} transparent depthWrite={false} toneMapped={false} />
    </mesh>}
    </group>
  </group>;
}
