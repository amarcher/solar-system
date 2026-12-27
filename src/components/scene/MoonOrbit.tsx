import { GanymedeAurora } from './GanymedeAurora';
import { IoPlume } from '../../features/pilot/IoPlume';
import { HeadsetTrack } from '../../sceneLayout/HeadsetTrack';
import { ganymedeBalance } from './ganymedeBalance';
import { galilean } from '../../features/pilot/galileanSky';
import { TitanHaze } from './TitanHaze';
import { MoonMarker, MoonTrack } from './MoonTrack';
import { useMoonTarget } from './useMoonTarget';
import { OrbitCount } from '../../features/pilot/OrbitCount';
import { IoOriginalOrbit, OrbitGuidePath, OrbitSweep } from '../../features/pilot/OrbitSweep';
import { TidalArrows, TideSourceRing } from '../../features/pilot/TidalArrows';
import { IoPower } from '../../features/pilot/IoPower';
import { TideReference } from '../../features/pilot/TideReference';
import { IoSection } from '../../features/pilot/IoSection';
import { ioSlice } from '../../features/pilot/ioInterior';
import { IoHeat } from '../../features/pilot/IoHotSpots';
import type { Guides } from '../../features/pilot/resonanceGuides';
import {resonant,laplace,meanAtLongitude,teachingOrbit,stretch,displayEccentricity} from '../../features/pilot/resonance';
import { exploreMoonOrbitRadius, orreryMoonHitRadius, ringSystem } from '../../astronomy/moonSpacing';
import { MoonTerrain } from '../../features/pilot/MoonTerrain';
import type {LocalLight} from '../../features/pilot/localLight';
import { IceField } from '../../features/visit/IceField';
import { transitRadius, transitLead, transitSunOffset } from '../../features/pilot/ioTransit';
import { moonVisualRadius } from '../../utils/moonFraming';
import { useRef, useMemo, useEffect, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import './SceneLabels.css';
import { Color, Quaternion, Vector3, SphereGeometry } from 'three';
import type { BufferAttribute, Group, Mesh, MeshStandardMaterial, ShaderMaterial } from 'three';
import type { Moon } from '../../types/celestialBody';
import { usePlanetTexture, useLunarSlopes } from '../../utils/textures';
import { getPlanetPosition, setMoonPosition } from '../../utils/planetPositions';
import { useGraphicsQuality } from '../../performance/useGraphicsQuality';
import { useLabelBelow } from './useLabelBelow';
import { weldSeamNormals } from '../../utils/weldSeamNormals';
import { moonOrbitPath, moonOrbitPoint, moonOrbitShape, moonSpinHours } from '../../astronomy/moonOrbitShape';

// Fallback colors for moons without textures, based on real surface appearance
const MOON_COLORS: Record<string, string> = {
  // Earth
  moon: '#c8c8c0',
  // Mars
  phobos: '#8a7d6b', deimos: '#9e9282',
  // Jupiter
  io: '#d4b84a', europa: '#c4b699', ganymede: '#8a8478', callisto: '#5a5650', amalthea: '#b84030',
  himalia: '#8d8a86', valetudo: '#8a8782', carme: '#a3857a', pasiphae: '#88868a',
  // Saturn
  titan: '#d4a850', enceladus: '#f0f0f0', mimas: '#d0d0d0', rhea: '#b8b4a8',
  dione: '#e0dcd0', tethys: '#e8e4d8', iapetus: '#6a4a30', hyperion: '#a89880',
  // Uranus
  titania: '#a8b0b8', oberon: '#8a7e72', miranda: '#b0b8c0', ariel: '#c8d0d8', umbriel: '#606058',
  // Neptune
  triton: '#c0b8a8', proteus: '#585858', nereid: '#787878',
  // Pluto
  charon: '#9a9088', nix: '#e0dcd8', hydra: '#d8d4d0',
};

/** Slowest Explore orbit, radians per second: about nine minutes a lap. */
const MIN_ORBIT_SPEED = 0.012;

/** Seeded pseudo-random number generator (mulberry32) for deterministic shapes. */
function seededRandom(seed: number) {
  let t = seed + 0x6D2B79F5;
  return () => {
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash a string into a number for use as a PRNG seed. */
function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  }
  return h >>> 0;
}

/**
 * Create a potato-shaped geometry by displacing sphere vertices with
 * low-frequency seeded noise. Each moon ID produces a unique but
 * deterministic shape.
 */
function createIrregularGeometry(radius: number, moonId: string): SphereGeometry {
  const geo = new SphereGeometry(radius, 24, 24);
  const pos = geo.attributes.position;
  const rand = seededRandom(hashString(moonId));

  // Pick a consistent elongation axis and strength for the whole moon
  const stretchTheta = rand() * Math.PI * 2;
  const stretchPhi = Math.acos(2 * rand() - 1);
  const stretchAxis = {
    x: Math.sin(stretchPhi) * Math.cos(stretchTheta),
    y: Math.sin(stretchPhi) * Math.sin(stretchTheta),
    z: Math.cos(stretchPhi),
  };
  const stretchAmount = 0.2 + rand() * 0.25; // 20-45% elongation

  // Build 3-4 broad lobes for gentle lumps
  const lobeCount = 3 + Math.floor(rand() * 2);
  const lobes: { x: number; y: number; z: number; strength: number; freq: number }[] = [];
  for (let i = 0; i < lobeCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    lobes.push({
      x: Math.sin(phi) * Math.cos(theta),
      y: Math.sin(phi) * Math.sin(theta),
      z: Math.cos(phi),
      strength: 0.08 + rand() * 0.14, // 8-22% displacement (gentler)
      freq: 1.2 + rand() * 1.0,       // broad, smooth bumps
    });
  }

  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i), pos.getZ(i));
    const dir = v.clone().normalize();
    let displacement = 0;
    for (const lobe of lobes) {
      const dot = dir.x * lobe.x + dir.y * lobe.y + dir.z * lobe.z;
      displacement += lobe.strength * Math.pow(Math.max(0, dot), lobe.freq);
    }
    // Elongate along the chosen axis
    const axisDot = dir.x * stretchAxis.x + dir.y * stretchAxis.y + dir.z * stretchAxis.z;
    const stretch = 1 + stretchAmount * axisDot * axisDot;
    const scale = (1 - 0.1 + displacement) * stretch;
    pos.setXYZ(i, dir.x * radius * scale, dir.y * radius * scale, dir.z * radius * scale);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  weldSeamNormals(geo);
  return geo;
}

interface MoonOrbitProps {
  disk?: import('../../features/pilot/jupiterDisk').JupiterDisk;
  headsetSpectrum?: import('./TitanHaze').HeadsetSpectrum;
  countClock?: import('../../features/pilot/alignment').ResonanceClock;
  showSweep?: boolean;
  tideSource?: import('../../features/pilot/tideSource').TideSource;
  tidalArrows?: boolean;
  tideReference?: boolean;
  plumePaths?: boolean;
  lighting?: LocalLight;
  moon: Moon;
  hidePath?: boolean;
  pointed?: boolean;
  parentRadius?: number;
  landing?: boolean;
  spacing?: number;
  hotSpot?: number;
  ioMap?: React.RefObject<import('three').Points | null>;
  ioHeat?: boolean;
  insideIo?: boolean;
  cycle?: React.RefObject<number> & Partial<Pick<import('../../features/pilot/alignment').ResonanceClock,'drawMoon' | 'ioForcing' | 'stereo'>>;
  circular?: boolean;
  surfaceCycle?: boolean;
  guides?: Guides;
  tilt?:number;
  skyFrame?: import('../../features/pilot/skyFrame').SkyFrame;
  startBearing?: number;
  ioPass?: number;
  passDirection?: Vector3;
  onClick?: () => void;
  showLabel?: boolean;
  paused?: boolean;
  compareAurora?: boolean;
  aurora?: boolean;
  selected?: boolean;
  /** False where something else takes the taps for this moon, as the headset view does. */
  interactive?: boolean;
}

const upAxis = new Vector3(0,1,0);
const ignoreRaycast = () => null;

export function MoonOrbit({ compareAurora, aurora, disk, insideIo, countClock, pointed, tideSource, tidalArrows, surfaceCycle, skyFrame, headsetSpectrum, showSweep, tideReference, ioMap, hotSpot, ioHeat, passDirection, ioPass, guides, circular, cycle, tilt=0, lighting, plumePaths, landing, parentRadius, spacing=1, startBearing, hidePath, moon, onClick, showLabel = true, paused = false, selected = false, interactive = true }: MoonOrbitProps) {
  const tideInk = useRef<ShaderMaterial>(null);
  const groupRef = useRef<Group>(null);
  const moonMeshRef = useRef<Mesh>(null);
  const arranged = useRef(false);
  const outgoing = useRef<Quaternion | undefined>(undefined);
  const lastPass = useRef<number | undefined>(undefined);
  const angleRef = useRef((hashString(moon.id) / 4294967296) * Math.PI * 2);
  const { settings } = useGraphicsQuality();
  const relief = useLunarSlopes(moon.id==='moon' && (selected && !landing));
  const diffuseMap = usePlanetTexture(moon.id, { detail: selected || (!!lighting && !!landing), maxWidth: settings.bodyWidth });
  const moonColor = MOON_COLORS[moon.id] || '#aaaaaa';

  // When textured, use a near-white color with a subtle moon color cast.
  const tintColor = useMemo(() => {
    if (diffuseMap) {
      const c = new Color('#ffffff');
      c.lerp(new Color(moonColor), 0.2);
      return c;
    }
    return new Color(moonColor);
  }, [moonColor, diffuseMap]);

  // R3F doesn't always detect map changing from undefined → Texture on re-render.
  useEffect(() => {
    if (moonMeshRef.current?.material) {
      const mat = moonMeshRef.current.material as MeshStandardMaterial;
      mat.map = diffuseMap;
      mat.needsUpdate = true;
    }
  }, [diffuseMap,relief]);

  // Derive a visual radius from real diameter, clamped for visibility.
  // Divisor of 25000 keeps moons visually smaller than their parent planet
  // while still large enough to see and click.
  const visualRadius = ioPass && moon.id === 'io' ? transitRadius(moon.diameter) : moonVisualRadius(moon.diameter);

  const irregularGeo = useMemo(
    () => moon.shape === 'irregular' ? createIrregularGeometry(visualRadius, moon.id) : null,
    [moon.shape, moon.id, visualRadius],
  );
  const { pad, side, active: chart, indicate, leave, labelEvents } = useMoonTarget(moon.id, groupRef, visualRadius);
  const fill = chart || (selected && moon.id === 'titan' && !parentRadius);
  const labelRef = useLabelBelow(visualRadius, { above: side === 'above', irregularMesh: irregularGeo ? moonMeshRef : undefined });

  // Orbit speed inversely proportional to orbital period, with a floor so
  // far-out moons still visibly travel (and visibly travel backwards).
  const orbitSpeed = moon.orbitalPeriod > 0 ? Math.max(0.5 / moon.orbitalPeriod, MIN_ORBIT_SPEED) : 0.3;
  const orientation = useMemo(() => new Quaternion(), []);

  const radius = exploreMoonOrbitRadius(moon, spacing);
  const participant=cycle && resonant(moon.id) ? moon.id : undefined;
  useLayoutEffect(() => {
    if (participant && groupRef.current) return cycle?.stereo?.bind('orbit', participant, groupRef.current);
  }, [participant, cycle]);
  const slice = useMemo(() => insideIo && participant==='io' ? ioSlice() : undefined, [insideIo,participant]);
  const stereoMap = !!headsetSpectrum;
  const surface = useMemo(() => {
    const base = lighting?.satellite;
    if (stereoMap) return {
      customProgramCacheKey: () => 'titan-stereo',
      onBeforeCompile(shader: Parameters<MeshStandardMaterial['onBeforeCompile']>[0]) {
        // The room fill keeps unlit bodies visible, but flattens the low
        // contrast mosaic. Restore limb shading without inventing features.
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `float facing = clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
           outgoingLight = pow(max(outgoingLight,vec3(0.)),vec3(1.42)) *
             (.17 + .89 * facing);
           #include <opaque_fragment>`,
        );
      },
    };
    if (!participant) return base;
    return {
      customProgramCacheKey: () => (base?.customProgramCacheKey() ?? 'room') + (slice ? '-io-interior' : '-resonance'),
      onBeforeCompile(shader: Parameters<MeshStandardMaterial['onBeforeCompile']>[0]) {
        base?.onBeforeCompile(shader);
        slice?.cut(shader);
        // Fade the illustrated night-side fill toward the limb. The
        // underlying sunlight, eclipses and Juno readings stay independent.
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float facing = clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
          totalEmissiveRadiance *= .12 + 1.42 * facing;`,
        );
      },
    };
  }, [lighting, participant, stereoMap,slice]);
  const globe = useMemo(() => moon.id === 'ganymede' ? ganymedeBalance(surface) : surface, [moon.id, surface]);
  const shape = useMemo(() => {
    const orbit=moonOrbitShape(moon);
    return participant?teachingOrbit(orbit,participant,tilt):orbit;
  }, [moon,participant,tilt]);
  const inverse = useMemo(()=>shape.frame.clone().invert(),[shape]);
  const track = useRef<BufferAttribute>(null);
  const changingOrbit = useRef({ base: shape, radius, value: { ...shape } });
  const pathPoints = useMemo(() => moonOrbitPath(shape, radius),[shape,radius]);
  const hitRadius = ringSystem(moon.parentPlanetId) ? orreryMoonHitRadius(moon,visualRadius)
    : parentRadius ? visualRadius * 1.25 : Math.max(visualRadius * 3, 0.3);

  const worldPos = useRef(new Vector3());
  const button = useRef<HTMLButtonElement>(null);
  const sight = useMemo(() => new Vector3(), []);
  const relative = useMemo(() => new Vector3(), []);
  // Check just the parent sphere. The larger invisible tap targets would
  // block every label if used for raycast occlusion.
  useFrame(({ camera }) => {
    if (!button.current) return;
    const parent = getPlanetPosition(moon.parentPlanetId);
    if (!parentRadius || !parent) {
      button.current.hidden = false;
      return;
    }
    sight.subVectors(camera.position,worldPos.current).normalize();
    relative.subVectors(parent,worldPos.current);
    const along = relative.dot(sight);
    button.current.hidden = along > 0 && relative.lengthSq()-along*along < parentRadius*parentRadius;
  });

  useFrame((_, delta) => {
    // Replay from the same sun-relative longitudes. Leave the measured
    // orbital planes and the relative rates intact, including during pause.
    // Carry the last rendered teaching position into the ordinary sky.
    // The orbit group now has a new frame, but its local point is still
    // the previous frame's. Explicit eclipses and transits stage their own sky.
    if (!participant && outgoing.current && groupRef.current && skyFrame && !ioPass && !passDirection) {
      relative.copy(groupRef.current.position).applyQuaternion(outgoing.current).applyQuaternion(inverse);
      angleRef.current = meanAtLongitude(Math.atan2(-relative.z, relative.x), shape.periapsis, shape.eccentricity);
      arranged.current = true;
    }
    outgoing.current = participant ? shape.frame : undefined;
    if (ioPass && lastPass.current !== ioPass) arranged.current = false;
    lastPass.current = ioPass;
    // In a room there is no fixed camera. Stage conjunction beside
    // Jupiter in the viewer's initial heading, then let them walk around.
    if (passDirection && (moon.id === 'io' || moon.id === 'europa')) {
      if (!arranged.current) {
        relative.copy(passDirection).applyQuaternion(inverse);
        angleRef.current = Math.atan2(-relative.z, relative.x) - transitLead[moon.id] - shape.periapsis;
        arranged.current = true;
      }
    } else if (startBearing === undefined) arranged.current = false;
    else if (!arranged.current) {
      const parent = getPlanetPosition(moon.parentPlanetId), sun = getPlanetPosition('sun');
      if (parent && sun) {
        relative.subVectors(sun,parent).applyQuaternion(inverse);
        let bearing = startBearing;
        if (ioPass && (moon.id === 'io' || moon.id === 'europa'))
          bearing = transitLead[moon.id] + transitSunOffset;
        else if (ioPass && moon.id === 'ganymede') bearing = -2.4;
        angleRef.current = Math.atan2(-relative.z,relative.x) - bearing - shape.periapsis;
        arranged.current = true;
      }
    }
    if (!paused) {
      angleRef.current += (ioPass ? Math.min(delta, .1) * .55 : delta) * orbitSpeed;
    }
    let orbit = shape;
    if (participant && cycle) {
      angleRef.current = laplace(participant, cycle.current) - shape.periapsis;
      if (changingOrbit.current.base !== shape || changingOrbit.current.radius !== radius)
        changingOrbit.current = { base: shape, radius, value: { ...shape } };
      orbit = changingOrbit.current.value;
      const forcing = slice && !circular ? cycle.ioForcing : undefined;
      const goal = circular ? 0 : displayEccentricity(participant) * (forcing?.fraction ?? 1);
      // Keep path and body together. A paused comparison holds mean longitude.
      if (orbit.eccentricity !== goal) {
        const step = delta * 2 * displayEccentricity(participant);
        const gap = goal - orbit.eccentricity;
        orbit.eccentricity = forcing || paused || Math.abs(gap) <= step ? goal : orbit.eccentricity + Math.sign(gap) * step;
        moonOrbitPath(orbit, radius, pathPoints);
        if (track.current) track.current.needsUpdate = true;
      }
      if (guides && countClock?.counting && showSweep) {
        // At each neighboring conjunction both bodies are at apsides.
        // Use the interpolated orbit so the marks follow circle/oval changes.
        const points = guides.encounters;
        if (participant !== 'ganymede')
          moonOrbitPoint(orbit, radius, -orbit.periapsis, points.io[participant === 'io' ? 0 : 1]).applyQuaternion(shape.frame);
        if (participant !== 'io')
          moonOrbitPoint(orbit, radius, Math.PI - orbit.periapsis, points.europa[participant === 'europa' ? 0 : 1]).applyQuaternion(shape.frame);
      }
      const deformation = stretch(participant, angleRef.current, orbit.eccentricity);
      slice?.update(angleRef.current, orbit.eccentricity);
      if (tideInk.current) tideInk.current.uniforms.strength.value = deformation.strength;
      if (surfaceCycle) moonMeshRef.current?.scale.setScalar(1);
      else {
        const blend = guides?.reveal.value ?? 1;
        const x = 1 + (deformation.x-1)*blend;
        const side = 1/Math.sqrt(x);
        moonMeshRef.current?.scale.set(x,side,side);
      }
      arranged.current = false;
    } else moonMeshRef.current?.scale.setScalar(1);
    if (skyFrame) angleRef.current = skyFrame.angle(moon.id, angleRef.current);
    if (groupRef.current) {
      const point = moonOrbitPoint(orbit,radius,angleRef.current,groupRef.current.position);
      if (participant) cycle?.drawMoon?.(participant, point.x, point.z, orbit.eccentricity, moonMeshRef.current?.scale.x ?? 1);
      // Local -X faces the parent. The same basis drives the surface camera.
      orientation.setFromAxisAngle(upAxis,Math.atan2(-point.z,point.x));
      if(moonMeshRef.current && !moon.chaoticRotation && !moon.rotationUnknown && moon.rotationPeriod===undefined)
        moonMeshRef.current.quaternion.copy(orientation);
      groupRef.current.getWorldPosition(worldPos.current);
      setMoonPosition(moon.id, worldPos.current.x, worldPos.current.y, worldPos.current.z, orientation.premultiply(shape.frame));
    }
    if((moon.chaoticRotation || moon.rotationUnknown || moon.rotationPeriod!==undefined) && !paused && moonMeshRef.current) {
      if (moon.chaoticRotation) {
        // Chaotic rotation: multi-axis tumble with per-moon deterministic rates
        const seed = hashString(moon.id);
        const r1 = 0.2 + (seed % 100) / 500;
        const r2 = 0.15 + ((seed >> 8) % 100) / 400;
        const r3 = 0.1 + ((seed >> 16) % 100) / 600;
        moonMeshRef.current.rotation.x += delta * r1;
        moonMeshRef.current.rotation.y += delta * r2;
        moonMeshRef.current.rotation.z += delta * r3;
      } else {
        // Synchronous (tidally locked) or explicit rotation period
        const periodHours = moonSpinHours(moon);
        const speed = periodHours !== 0 ? 0.3 / Math.abs(periodHours / 24) : 0.1;
        const direction =
          (moon.rotationPeriod !== undefined && moon.rotationPeriod < 0)
            ? -1
            : (moon.retrograde ? -1 : 1);
        moonMeshRef.current.rotation.y += delta * speed * direction;
      }
    }
  }, -2);
  // The orbit callback above writes fresh transforms each frame. Apply
  // the observer's scale only after its camera has settled at priority -1.
  useFrame(()=>{
    const body = disk?.companion(moon.id);
    if (!body) return;
    groupRef.current?.position.multiplyScalar(body.factor);
    moonMeshRef.current?.scale.setScalar(body.radius / visualRadius);
  }, -.75);

  return (
    <group quaternion={shape.frame} name={participant ? 'resonance-plane-' + participant : ''}
      userData={{ satelliteId: moon.id, orbit: participant ? changingOrbit : undefined }}>
      {pointed && !selected && !hidePath && <HeadsetTrack id={moon.id} points={pathPoints} />}
      {chart && !selected && !hidePath && <MoonTrack id={moon.id} points={pathPoints} />}
      {participant && guides ? (!selected || slice) && !hidePath && (
        <OrbitGuidePath id={participant} guides={guides} orbit={changingOrbit} points={pathPoints} />
      ) : <lineLoop visible={!selected && !hidePath}>
        <bufferGeometry>
          <bufferAttribute ref={track} attach="attributes-position" args={[pathPoints, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#ffffff" transparent opacity={0.12} depthWrite={false} />
      </lineLoop>}
      {slice && cycle && guides && !circular && !hidePath &&
        <IoOriginalOrbit guides={guides} orbit={changingOrbit} original={shape} radius={radius} clock={cycle} />}
      {showSweep && participant && cycle && guides && !hidePath && (
        <OrbitSweep id={participant} cycle={cycle} guides={guides} orbit={changingOrbit} radius={radius} />
      )}
      <group ref={groupRef}>
        {participant && countClock && guides && !hidePath &&
          <OrbitCount guides={guides} focused={!showSweep} radius={visualRadius} clock={countClock} id={participant} />}
        {chart && <MoonMarker id={moon.id} radius={visualRadius} />}
        {participant && tideSource?.source===participant && <TideSourceRing radius={visualRadius}/>}
        {slice && cycle && !circular && <IoPower radius={visualRadius} clock={cycle} />}
        {participant && tideReference && <TideReference name={moon.name} radius={visualRadius} />}
        <mesh
          ref={moonMeshRef}
          userData={{lunarGlobe:!!lighting && landing && moon.id==='moon', destination:{kind:'moon',id:moon.id,name:moon.name}}}
          geometry={irregularGeo ?? undefined}
          raycast={interactive ? undefined : ignoreRaycast}
          onClick={(e) => { e.stopPropagation(); if (!parentRadius && e.delta < 5) onClick?.(); }}
          onPointerDown={indicate}
          onPointerMove={indicate}
          onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
          onPointerOut={() => { leave(); document.body.style.cursor = ''; }}
        >
          {aurora && <GanymedeAurora compare={compareAurora} radius={visualRadius} paused={paused}/>}
          {slice && <IoSection radius={visualRadius} slice={slice}/>}
          {participant && tidalArrows && <TidalArrows field={tideSource} radius={visualRadius} ink={tideInk} />}
          {participant === 'io' && ioHeat && <IoHeat mapRef={ioMap} selected={hotSpot} radius={visualRadius}/>}
          {landing && lighting && moon.id==='io' && <IoPlume radius={visualRadius} paused={paused} paths={plumePaths} />}
          {landing && lighting && (moon.id==='moon'||galilean(moon.id)) && <MoonTerrain blendIce={moon.id==='europa' && !!guides} id={moon.id} lighting={lighting} radius={visualRadius}/>}
          {landing && !lighting && moon.id==='europa' && <IceField radius={visualRadius}/>}
          {!irregularGeo && <sphereGeometry args={[visualRadius, parentRadius || selected ? 128 : 24, parentRadius || selected ? 96 : 24, lighting && moon.id==='moon' ? Math.PI : 0]} />}
          <meshStandardMaterial
            key={(lighting ? 'pilot' : 'standard') + (slice ? '-inside' : participant ? '-resonance' : '')}
            {...globe}
            // Display fill preserves the texture on eclipsed participants
            // in the staged resonance illustration, including tabletop XR.
            emissive={participant ? '#e3eaff' : fill ? tintColor : '#000000'}
            emissiveMap={participant || fill ? diffuseMap : null}
            emissiveIntensity={participant ? .13 : fill ? .38 : 0}
            normalMap={relief}
            normalScale={[2.5,2.5]}
            map={diffuseMap}
            color={tintColor}
            roughness={0.75}
            metalness={0}
          />
        </mesh>

        {moon.id === 'titan' && !!parentRadius && lighting && (
          <TitanHaze flight={lighting} mapped={false} radius={visualRadius} selected={false} />
        )}
        {moon.id === 'titan' && !parentRadius && (selected || chart || headsetSpectrum) && <TitanHaze headset={headsetSpectrum} mapped={!!diffuseMap} radius={visualRadius} selected={selected} />}

        {/* Enlarged invisible hit area */}
        <mesh
          ref={pad}
          userData={{ planetHitArea: chart, overview: chart }}
          visible={false}
          raycast={interactive && !parentRadius ? undefined : ignoreRaycast}
          onClick={(e) => { e.stopPropagation(); if (!parentRadius && e.delta < 5) onClick?.(); }}
          onPointerDown={indicate}
          onPointerMove={indicate}
          onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
          onPointerOut={() => { leave(); document.body.style.cursor = ''; }}
        >
          <sphereGeometry args={[hitRadius, 16, 16]} />
          <meshBasicMaterial />
        </mesh>

        {showLabel && side !== 'hidden' && (
          <group ref={labelRef}>
            <Html
              center
              style={{ pointerEvents: 'none' }}
            >
              <button
                type="button"
                ref={button}
                className={'scene-label scene-label--moon scene-label--' + (side ?? 'below')}
                {...labelEvents}
                aria-label={`Explore ${moon.name}`}
                onClick={(e) => { e.stopPropagation(); onClick?.(); }}
              >
                {moon.name}
              </button>
            </Html>
          </group>
        )}
      </group>
    </group>
  );
}
