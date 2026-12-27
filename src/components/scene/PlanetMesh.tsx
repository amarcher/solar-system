import { melasSpin } from '../../features/pilot/melas';
import { useFocusedSpace } from '../../sceneLayout/useFocusedSpace';
import { EarthSitePin } from './EarthSitePin';
import { EarthSiteContext } from './earthSiteContext';
import { earthSite } from '../../astronomy/earthSite';
import { MoonTerrain } from '../../features/pilot/MoonTerrain';
import { RockySky } from '../../features/pilot/RockySky';
import { rockyWorld } from '../../features/pilot/rockyWorld';
import { WorldHold } from '../../features/pilot/worldHold';
import { useEarthWater } from './earthWater';
import { earthLight } from './earthLight';
import { earthNightMap } from '../../data/textureManifest';
import { bandAtRadius } from '../../data/ringBands';
import { RingPointer, traceBand, ringLight, ringShadow, type RingLight } from './ringShadow';
import { useJupiterClouds } from './useJupiterClouds';
import { MoonSizing, GlobeSizing, LabelLayout, leaderStyle } from './labelLayout';
import { cloudWorld } from '../../features/pilot/cloudWorld';
import { CloudDeck } from '../../features/pilot/CloudDeck';
import type {LocalLight} from '../../features/pilot/localLight';
import { getPlanetPosition } from '../../utils/planetPositions';
import { planetRingOuterMultiplier } from '../../utils/planetExtent';
import { useContext, useRef, useMemo, useEffect } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { Mesh, AdditiveBlending, Color, DoubleSide, Matrix4, Quaternion, RingGeometry, Vector3 } from 'three';
import type { Group, ShaderMaterial, MeshStandardMaterial } from 'three';
import type { Planet } from '../../types/celestialBody';
import { usePlanetTexture, useTexturePath, useRingTexture } from '../../utils/textures';
import * as AstronomyService from '../../astronomy/AstronomyService';
import { celestialRotationMatrix } from '../../astronomy/celestialCoordinates';
import { useGraphicsQuality } from '../../performance/useGraphicsQuality';
import { useLabelBelow } from './useLabelBelow';
import './SceneLabels.css';

// Solar System Scope, CC BY 4.0. See scripts/assets/planet-previews.sh.
// Inline the compressed bytes so a stalled network cannot block the preview.
// useTexturePath still skips decoding and uploading covered planets.
const previews = import.meta.glob<string>('./planetPreviews/*.webp', {
  query: '?inline', import: 'default', eager: true,
});

interface PlanetMeshProps {
  melas?: boolean;
  olympus?: boolean;
  stormGuide?: import('../../features/pilot/stormGuide').StormGuide;
  skyFrame?: import('../../features/pilot/skyFrame').SkyFrame;
  lightning?: import('../../features/pilot/lightning').JovianLightning;
  cloudFlight?: boolean;
  cloudSound?: import('../../features/pilot/cloudSound').CloudSound;
  cruising?: boolean;
  lighting?: LocalLight;
  planet: Planet;
  rotationRef?: React.RefObject<import("three").Quaternion>;
  background?: boolean;
  teachingPhases?: boolean;
  onClick?: () => void;
  showLabel?: boolean;
  /** When true, moons are visible — shrink hit area so moon clicks get through */
  showMoons?: boolean;
  paused?: boolean;
  /** Multiplier for rotation speed. Only used with artistic rotation. */
  timeScale?: number;
  /** When true, rotation is physically accurate: one full rotation per rotationPeriod of sim time. */
  useRealRotation?: boolean;
  /** Simulation time ref for absolute rotation computation (orrery mode). */
  timeRef?: React.RefObject<number>;
}

const TWO_PI = Math.PI * 2;

export function PlanetMesh({ lightning, cloudFlight, cloudSound, cruising, olympus, melas, stormGuide, skyFrame, lighting, rotationRef, background, teachingPhases, planet, onClick, showLabel = true, showMoons = false, paused = false, timeScale = 1, useRealRotation = false, timeRef }: PlanetMeshProps) {
  const morningSet = useRef<boolean | undefined>(undefined);
  const hitRadius = Math.max(planet.visualRadius * 3, 1);
  const sizing = useContext(GlobeSizing);
  const mark = useRef<Mesh>(null);
  const hold = useContext(WorldHold);
  const indicate = sizing || (showMoons && hold) ? (e: ThreeEvent<PointerEvent>) => {
    if (e.intersections[0]?.object !== e.object) return;
    if (e.type === 'pointermove' && e.buttons) return;
    const canvas = e.nativeEvent.target;
    if (canvas instanceof Element && canvas.closest('.app--cinema')) return;
    if (e.type === 'pointerdown') hold?.(planet.id, e.nativeEvent);
    sizing?.indicate(planet.id, e.pointerType === 'touch' ? 700 : 900);
  } : undefined;
  const leave = () => sizing?.leave(planet.id);
  const space = useFocusedSpace();
  const sitePicker = useContext(EarthSiteContext);
  const picker = planet.id === 'earth' && showMoons ? sitePicker : undefined;
  const pressed = useRef<ReturnType<typeof earthSite> | null>(null);
  const pick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const site = pressed.current;
    pressed.current = null;
    if (e.delta >= 7) return;
    if (picker && site) picker.select(site, e.clientX, e.clientY);
    else onClick?.();
  };
  const display = useRef<Group>(null);
  const padding = useRef<Mesh>(null);
  const meshRef = useRef<Mesh>(null);
  const cloudRef = useRef<Mesh>(null);
  const axisRef = useRef<Group>(null);
  const earthBasis = useMemo(() => new Matrix4(), []);
  const pole=useMemo(()=>new Vector3(),[]);
  const north=useMemo(()=>new Vector3(0,1,0),[]);
  const poleDay=useRef<number | undefined>(undefined);
  const isRealEarth = useRealRotation && planet.id === 'earth';
  const { settings } = useGraphicsQuality();
  // Explore already tilts the spin axis past 90° for retrograde planets.
  // In the IAU convention Pluto's positive pole also encodes that reversal.
  const spinSign=useRealRotation && planet.id!=='pluto' && planet.rotationPeriod<0 ? -1 : 1;
  const surface = usePlanetTexture(planet.id, { detail: teachingPhases, maxWidth: settings.bodyWidth });
  // Only rendered globes use previews. Arrival checks still wait for the full map.
  const preview = useTexturePath(surface ? '' : previews[`./planetPreviews/${planet.id}.webp`] ?? '');
  const diffuseMap = surface ?? preview;
  const jupiter = planet.id === 'jupiter' && showMoons && settings.bodyWidth >= 2048;
  const base = useJupiterClouds(jupiter, meshRef, paused, useRealRotation ? timeRef : undefined, stormGuide, lighting);
  const earth = useMemo(() => planet.id === 'earth' ? earthLight() : undefined, [planet.id]);
  const closeEarth = showMoons && !teachingPhases && !lighting && !background ? earth : undefined;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const water = useEarthWater(!!closeEarth);
  const lights = useTexturePath(closeEarth && !saveData && settings.bodyWidth >= 2048 ? earthNightMap.variants[0].path : '');
  const bands = useRingTexture(planet.id);
  const rings = useMemo(() => bands && ringLight(planet.id,bands),[planet.id,bands]);
  const material = useMemo(() => rings ? ringShadow(rings,base) : base,[rings,base]);
  const frame = useMemo(()=>new Quaternion(),[]);
  const cloudMap = useTexturePath(planet.id === 'earth' ? '/textures/2k/earth_clouds.jpg' : '');

  useFrame(({camera}, delta) => {
    closeEarth?.update(lights,water,cloudMap);
    const sunRay = closeEarth?.uniforms.earthSun ?? rings?.ringSun;
    if (sunRay && display.current) {
      const center = getPlanetPosition(planet.id);
      const source = getPlanetPosition('sun');
      if (center) {
        // The room rotates the whole system, including its point light.
        const ray = sunRay.value.copy(center).negate();
        if (source) ray.add(source);
        ray.normalize().applyQuaternion(display.current.getWorldQuaternion(frame));
      }
    }
    const globe = sizing?.get(planet.id);
    if (display.current) {
      const scale = display.current.scale.x;
      // Ease the chart enlargement away as the detail camera approaches.
      const retreat = showMoons && !teachingPhases && !paused && scale > 1.001;
      display.current.scale.setScalar(globe?.scale ?? (retreat ? 1 + (scale - 1) * Math.exp(-10 * delta) : 1));
    }
    if (mark.current && globe) {
      mark.current.visible = (sizing?.remaining(planet.id) ?? 0) > 0;
      if (mark.current.visible) {
        mark.current.quaternion.copy(camera.quaternion);
        mark.current.scale.setScalar(planet.visualRadius * (1 + 5 / globe.pixels));
      }
    }
    if (isRealEarth && timeRef && AstronomyService.isReady()) {
      const time = new Date(timeRef.current);
      // SiderealTime is apparent sidereal time in the equator of date.
      // Transform that tilted frame into the scene's J2000 ecliptic basis.
      celestialRotationMatrix(AstronomyService.getEarthEquatorialRotation(time), 'ecliptic', earthBasis);
      axisRef.current?.quaternion.setFromRotationMatrix(earthBasis);
      // SphereGeometry places Greenwich at +X; positive Y spin is eastward.
      const siderealRad = AstronomyService.getSiderealTime(time) * (TWO_PI / 24);
      if (meshRef.current) meshRef.current.rotation.y = siderealRad;
      if (cloudRef.current) cloudRef.current.rotation.y = siderealRad + timeRef.current * 0.0000000001;
      return;
    }
    if(useRealRotation && timeRef && axisRef.current && planet.id!=='ceres' && AstronomyService.isReady()){
      const day=Math.floor(timeRef.current/86400000);
      if(day!==poleDay.current){
        poleDay.current=day;
        const v=AstronomyService.planetPole(planet.id,new Date(timeRef.current));
        axisRef.current.quaternion.setFromUnitVectors(north,pole.set(v.x,v.y,v.z).normalize());
      }
    }
    // Pause stops incremental animation. The Orrery clock can still be
    // scrubbed or set explicitly, so always sample its absolute orientation.
    if (paused && !(useRealRotation && timeRef)) return;

    if (useRealRotation && timeRef) {
      // Other planets retain their existing J2000 rotation convention.
      const simTimeMs = timeRef.current;
      // We don't know their prime meridian orientation, but consistent
      // rotation relative to time is still correct.
      const J2000_MS = 946684800000; // 2000-01-01T00:00:00Z
      const elapsed = simTimeMs - J2000_MS;
      const periodMs = Math.abs(planet.rotationPeriod) * 3600 * 1000;
      const direction = spinSign;
      const rotation = periodMs > 0 ? (elapsed / periodMs) * TWO_PI * direction : 0;
      if (meshRef.current) meshRef.current.rotation.y = rotation % TWO_PI;
      if (cloudRef.current) cloudRef.current.rotation.y = rotation % TWO_PI;
    } else if (useRealRotation) {
      // Fallback: accumulate delta if no timeRef (shouldn't happen in orrery)
      const periodSec = Math.abs(planet.rotationPeriod) * 3600;
      const angularVel = periodSec > 0 ? TWO_PI / periodSec : 0;
      const direction = spinSign;
      const simDelta = delta * timeScale;
      if (meshRef.current) meshRef.current.rotation.y += simDelta * angularVel * direction;
      if (cloudRef.current) cloudRef.current.rotation.y += simDelta * angularVel * direction;
    } else {
      // Artistic rotation (explore mode)
      const scaledDelta = delta * timeScale * (melas ? .12 : 1);
      if (meshRef.current) {
        const speed = planet.rotationPeriod !== 0 ? 0.3 / Math.abs(planet.rotationPeriod / 24) : 0.1;
        const direction = spinSign;
        meshRef.current.rotation.y += scaledDelta * speed * direction;
      }
      if (cloudRef.current) {
        const speed = planet.rotationPeriod !== 0 ? 0.3 / Math.abs(planet.rotationPeriod / 24) : 0.1;
        const direction = spinSign;
        cloudRef.current.rotation.y += scaledDelta * speed * direction + scaledDelta * 0.008;
      }
    }
  }, rotationRef ? -1.8 : 0);
  useFrame(() => {
    if (closeEarth && meshRef.current && cloudRef.current)
      closeEarth.align(meshRef.current.rotation.y, cloudRef.current.rotation.y);
  });
  useFrame(() => {
    if (!melas) morningSet.current = undefined;
    if (melas && morningSet.current !== !!olympus && !useRealRotation && axisRef.current && meshRef.current) {
      const sun = getPlanetPosition('sun');
      if (sun) {
        const local = axisRef.current.worldToLocal(new Vector3().copy(sun));
        meshRef.current.rotation.y = melasSpin(local.x, local.z, olympus);
        morningSet.current = !!olympus;
      }
    }
    if (skyFrame && meshRef.current)
      meshRef.current.rotation.y = skyFrame.angle('jupiter-spin', meshRef.current.rotation.y);
    if (rotationRef) meshRef.current?.getWorldQuaternion(rotationRef.current);
  }, -1.5);

  useFrame(({size}) => {
    if (!padding.current) return;
    const globe = sizing?.get(planet.id);
    const target = space.background.padding(planet.id, Math.min(size.width, size.height));
    padding.current.userData.overview = !!sizing || target > 0;
    const radius = globe ? planet.visualRadius * Math.max(1 + 5 / globe.pixels, 22 / globe.pixels)
      : target ? Math.max(planet.visualRadius, target) : hitRadius;
    padding.current.scale.setScalar(radius);
  }, -0.2);

  const isGasGiant = planet.category === 'gas-giant' || planet.category === 'ice-giant';
  const segments = teachingPhases || closeEarth || jupiter ? 128 : isGasGiant ? 48 : 32;

  // When textured, use a near-white color with a subtle planet color cast.
  // Lerp 15% toward planet.color so the texture drives appearance while
  // retaining a hint of the characteristic hue. Full planet.color was
  // crushing texture detail (e.g. Earth's blue killed continent greens).
  const tintColor = useMemo(() => {
    if (diffuseMap) {
      const c = new Color('#ffffff');
      c.lerp(new Color(planet.color), 0.15);
      return background ? c.multiplyScalar(.38) : c;
    }
    return new Color(planet.color);
  }, [planet.color, diffuseMap, background]);

  // R3F doesn't always detect map changing from undefined → Texture on re-render.
  // Imperatively apply the texture when it finishes loading.
  useEffect(() => {
    if (meshRef.current?.material) {
      const mat = meshRef.current.material as MeshStandardMaterial;
      mat.map = diffuseMap;
      mat.needsUpdate = true;
    }
  }, [diffuseMap]);

  const axialTiltRad = planet.axialTilt * (Math.PI / 180);
  const ringed = planet.hasRings && (planet.id === 'saturn' || planet.id === 'uranus');
  const labels = useContext(LabelLayout);
  const side = labels.get(planet.id);
  const leader = labels.leaders.get(planet.id);
  const labelRef = useLabelBelow(planet.visualRadius, {
    side,
    ring: ringed ? { plane: axisRef, radius: planet.visualRadius * planetRingOuterMultiplier(planet.id) } : undefined,
  });

  return (
    <group ref={display}>
      {sizing && (
        <mesh ref={mark} name={'aim-' + planet.id} visible={false} raycast={() => {}} renderOrder={10}>
          <ringGeometry args={[.92, 1, 64]} />
          <meshBasicMaterial color="#ffd995" transparent opacity={.9} depthWrite={false} depthTest={false} />
        </mesh>
      )}
      {/* Invisible enlarged hit area for easier clicking/tapping */}
      {!showMoons && (
        <mesh
          onClick={pick}
          onPointerDown={indicate}
          onPointerMove={indicate}
          onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
          onPointerOut={() => { leave(); document.body.style.cursor = ''; }}
          visible={false}
          ref={padding}
          userData={{ planetHitArea: true, overview: !!sizing }}
        >
          <sphereGeometry args={[1, 24, 16]} />
          <meshBasicMaterial />
        </mesh>
      )}

      {/* Axial tilt group — everything inside spins around the tilted local Y axis */}
      <group name={`planet-axis-${planet.id}`} ref={axisRef} rotation-x={isRealEarth ? -axialTiltRad : 0} rotation-z={isRealEarth ? 0 : axialTiltRad}>
        {/* Planet sphere */}
        <mesh
          ref={meshRef}
          name={planet.id==='earth'?'Earth map':undefined}
          onPointerOut={sizing ? leave : undefined}
          userData={{destination:{kind:'planet',id:planet.id,name:planet.name}}}
          onClick={pick}
          onPointerDown={picker ? e => {
            pressed.current = e.uv && e.button === 0 ? earthSite(e.uv) : null;
            indicate?.(e);
          } : indicate}
          onPointerMove={indicate}
        >
          {picker?.site && <EarthSitePin site={picker.site} radius={planet.visualRadius} />}
          <sphereGeometry args={[planet.visualRadius, segments, segments]} />
          <meshStandardMaterial
            key={(closeEarth?.surface ?? material)?.customProgramCacheKey() ?? 'standard'}
            {...(closeEarth?.surface ?? material)}
            map={diffuseMap}
            color={tintColor}
            roughness={0.7}
            metalness={0}
          />
          {lighting && rockyWorld(planet.id) && <MoonTerrain key={planet.id} id={planet.id} radius={planet.visualRadius} lighting={lighting}/>}
          {lighting && (planet.id === 'venus' || planet.id === 'mars') && <RockySky id={planet.id} radius={planet.visualRadius} lighting={lighting}/>}
          {/* Only the web pilot descends through this layer. XR uses CloudFlightView. */}
          {lighting && cloudFlight && cloudWorld(planet.id) && <CloudDeck rings={planet.id === 'saturn' ? bands : undefined} lightning={lightning} sound={cloudSound} moving={cruising} world={planet.id} radius={planet.visualRadius} lighting={lighting} paused={paused}/>}
        </mesh>

        {teachingPhases && !lighting && planet.id === 'earth' && (
          <mesh>
            <sphereGeometry args={[planet.visualRadius * 1.012, segments, segments]} />
            <shaderMaterial transparent depthWrite={false} blending={AdditiveBlending}
              vertexShader={`
                varying float rim;
                void main() {
                  vec4 view = modelViewMatrix * vec4(position, 1.);
                  rim = 1. - clamp(dot(normalMatrix * normal, normalize(-view.xyz)), 0., 1.);
                  gl_Position = projectionMatrix * view;
                }`}
              fragmentShader={`
                varying float rim;
                void main() {
                  gl_FragColor = vec4(.23, .61, 1., .73 * pow(rim, 3.) * (1. - smoothstep(.77, 1., rim)));
                }`} />
          </mesh>
        )}

        {/* Earth cloud layer — slightly larger sphere rotating independently */}
        {planet.id === 'earth' && cloudMap && (
          <mesh ref={cloudRef}>
            <sphereGeometry args={[planet.visualRadius * (teachingPhases || closeEarth ? 1.003 : 1.015), segments, segments]} />
            <meshStandardMaterial
              key={closeEarth ? 'earth-clouds' : lighting?'pilot':'standard'}
              {...(closeEarth?.clouds ?? lighting?.cloud)}
              map={cloudMap}
              roughness={1}
              transparent
              opacity={closeEarth ? 1 : teachingPhases ? .46 : .25}
              depthWrite={false}
            />
          </mesh>
        )}

        {/* Rings — Saturn and Uranus only. Jupiter's and Neptune's real rings
            are far too faint to see at this scale; rendering them was reading
            as "Jupiter looks like Saturn", which is the wrong thing to teach. */}
        {planet.hasRings && rings && (
          <ProceduralRings focused={showMoons} light={rings} planet={planet} enhance={showMoons && planet.id === 'uranus'} />
        )}
      </group>

      {/* Name label — outside tilt group so it stays upright.
          A real <button> so the planet is clickable and keyboard-reachable
          even though the mesh itself is a tiny moving target. */}
      {showLabel && (side !== 'hidden' || sizing) && (
        <group ref={labelRef}>
          <Html center style={{ pointerEvents: 'none' }}>
            <button
              type="button"
              className={`scene-label scene-label--${leader ? 'leader' : side ?? 'below'}`}
              style={leaderStyle(leader)}
              aria-label={`Explore ${planet.name}`}
              onPointerDown={e => (sizing || showMoons) && hold?.(planet.id, e.nativeEvent)}
              onPointerEnter={() => sizing?.indicate(planet.id, 900)}
              onPointerLeave={leave}
              onFocus={() => sizing?.indicate(planet.id, 1400)}
              onBlur={leave}
              onClick={(e) => { e.stopPropagation(); onClick?.(); }}
            >
              {planet.name}
            </button>
          </Html>
        </group>
      )}
    </group>
  );
}

/**
 * Ring shader with an analytic planet shadow.
 *
 * The previous implementation used the renderer's shadow maps
 * (planet castShadow → ring receiveShadow). A 1024px point-light cube map
 * stretched over the whole system meant the thin ring spanned only a few
 * shadow texels at system-view distances, so entire rings randomly resolved
 * as "in shadow" and blinked out as the camera moved.
 *
 * Since the Sun is a known point at the origin and the planet is a sphere of
 * known radius at the ring's center, the shadow is computed analytically per
 * fragment instead: a ray-sphere test from the fragment toward the Sun.
 * Resolution-independent, never flickers, and gives a soft penumbra for free.
 */
const RING_VERTEX_SHADER = /* glsl */ `
  varying vec3 ringPoint;
  uniform float uPlanetRadius;
  void main() {
    ringPoint=mat3(modelMatrix)*position/(length(modelMatrix[0].xyz)*uPlanetRadius);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;

const RING_FRAGMENT_SHADER = /* glsl */ `
  uniform float uContrast;
  uniform float ringInner, ringOuter;
  uniform float cueRadius, cueHalf, cueOpacity;
  uniform sampler2D ringBands;
  uniform vec3 ringSun;
  varying vec3 ringPoint;

  void main() {
    // Interpolating radial UVs across a polygon offsets narrow gaps.
    // Both shadows and the face of the ring use the exact radial distance.
    float radius=length(ringPoint);
    vec4 tex=texture2D(ringBands,vec2((radius-ringInner)/(ringOuter-ringInner),.5));
    float t = -dot(ringPoint,ringSun);
    float d = length(ringPoint + ringSun*max(t,0.));
    float edge = max(.012,fwidth(d)*.75);
    float lit = smoothstep(1.-edge,1.+edge,d);

    // Shadowed ring keeps a little planetshine/ambient so it reads as shadow,
    // not a hole in the ring.
    float light = 0.3 + 0.7 * lit;
    gl_FragColor = vec4(tex.rgb * light, min(1.0, tex.a * uContrast));

    if(cueOpacity>0.){
      float pixel=min(.038,max(.0001,fwidth(radius)));
      // Bracket resolved bands so the dark division stays visible.
      float offset=abs(radius-cueRadius);
      float edgeDistance=mix(offset,abs(offset-cueHalf),smoothstep(1.2,2.3,cueHalf/pixel));
      float cue=cueOpacity*(1.-smoothstep(.45*pixel,1.45*pixel,edgeDistance));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,.58,.13),cue);
      gl_FragColor.a=max(gl_FragColor.a, cue);
    }
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function ProceduralRings({ planet, enhance, light, focused }: { focused: boolean; planet: Planet; enhance: boolean; light:RingLight }) {
  const innerMul = light.ringInner.value;
  const outerMul = light.ringOuter.value;
  const innerR = planet.visualRadius * innerMul;
  const outerR = planet.visualRadius * outerMul;

  const mesh = useRef<Mesh<RingGeometry,ShaderMaterial>>(null);
  const chart = useContext(MoonSizing);
  const interactive = !!chart && focused;
  const pointer = useContext(RingPointer);
  const xr = pointer?.id === planet.id ? pointer : null;
  const leave = xr?.leave;
  useEffect(() => leave, [leave]);
  const projected = useMemo(() => new Vector3(), []);
  const tag = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const ring = mesh.current;
    if (!ring || (!interactive && !leave)) return;
    return () => {
      delete ring.userData.cueUntil;
      delete ring.userData.band;
    };
  }, [interactive,leave]);
  const anchor = useRef<Group>(null);
  const data = useMemo(()=>({destination:{kind:'planet',id:planet.id,name:planet.name}}),[planet]);
  const pick = (event: ThreeEvent<MouseEvent>) => {
    const ring = mesh.current;
    const id = planet.id;
    if (!ring || !chart?.has(id) || event.delta >= 7 || event.button!==0 ||
      (id!=='saturn' && id!=='uranus')) return;
    const point = ring.worldToLocal(event.point.clone());
    const band = bandAtRadius(id,point.length()/planet.visualRadius);
    if(!band) return;
    event.stopPropagation();
    traceBand(ring,id,band);
    if(anchor.current) anchor.current.position.copy(point);
    if(tag.current){
      tag.current.textContent=band.label;
      tag.current.dataset.until=String(ring.userData.cueUntil);
    }
  };
  const geometry = useMemo(() => new RingGeometry(innerR, outerR, 256, 1), [innerR,outerR]);
  useFrame(()=>{
    const ring=mesh.current;
    if (!ring) return;
    const remaining=(ring.userData.cueUntil ?? 0)-performance.now();
    const opacity=Math.min(1,Math.max(0,remaining/500));
    ring.material.uniforms.cueOpacity.value=.88*opacity;
    if (tag.current) {
      const value = Number(tag.current.dataset.until)===ring.userData.cueUntil ? String(opacity) : '0';
      if (tag.current.style.opacity!==value) tag.current.style.opacity=value;
    }
  });

  const uniforms = useMemo(() => ({
    // Compensate for subpixel bands in the wide Uranus flyout.
    uContrast: { value: enhance ? 14 : 1 },
    ...light,
    cueRadius: {value:0}, cueHalf:{value:0}, cueOpacity:{value:0},
    uPlanetRadius: { value: planet.visualRadius },
  }), [light, planet.visualRadius, enhance]);

  return (
    <mesh ref={mesh} name="rings" rotation-x={Math.PI / 2} geometry={geometry} userData={data}
      onClick={interactive ? pick : undefined}
      {...(xr && {
        pointerEvents: 'auto' as const,
        // XR resolves a single closest hit. Discard empty radii before
        // that choice so a moon behind transparent space stays available.
        raycast: ((ray, hits) => {
          const ring = mesh.current;
          if (!ring) return;
          const start = hits.length;
          Mesh.prototype.raycast.call(ring,ray,hits);
          for(let i=hits.length-1;i>=start;i--){
            const point=ring.worldToLocal(hits[i].point.clone());
            if(!bandAtRadius(xr.id,point.length()/planet.visualRadius)) hits.splice(i,1);
          }
        }) as Mesh['raycast'],
        onPointerMove: (e:ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          xr.move(e.point);
        },
        onPointerOut: xr.leave,
        onPointerDown: (e:ThreeEvent<PointerEvent>) => {
          const ring=mesh.current;
          if(!ring) return;
          const point='localPoint' in e ? e.localPoint as Vector3 : ring.worldToLocal(e.point.clone());
          const feature=bandAtRadius(xr.id,point.length()/planet.visualRadius);
          if(!feature) return;
          e.stopPropagation();
          xr.press({ring,feature});
        },
      })}>
      {interactive && <group ref={anchor}>
        <Html center style={{pointerEvents:'none'}} zIndexRange={[90,80]}
          calculatePosition={(object,camera,size)=>{
            const p=projected.setFromMatrixPosition(object.matrixWorld).project(camera);
            if (Math.abs(p.x)>1 || Math.abs(p.y)>1) return [-500,-500];
            return [
              Math.max(70,Math.min(size.width-70,(1+p.x)*size.width/2)),
              Math.max(54,(1-p.y)*size.height/2),
            ];
          }}>
          <span ref={tag} className="ring-caption" role="status" />
        </Html>
      </group>}
      <shaderMaterial
        vertexShader={RING_VERTEX_SHADER}
        fragmentShader={RING_FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        side={DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}
