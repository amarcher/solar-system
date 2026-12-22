import { EarthSiteContext } from './earthSiteContext';
import { jovianLight, trio } from '../../astronomy/jovianLight';
import { MeetingPair } from './labelLayout';
import { pairs, thirdMoon } from '../../astronomy/jovianMeetings';
import { ganymedeBalance } from './ganymedeBalance';
import { TitanHaze } from './TitanHaze';
import { MoonMarker, MoonTrack } from './MoonTrack';
import { useMoonTarget } from './useMoonTarget';
import { lunarDistance, lunarSize } from '../../features/moonLab/scene';
import { MathUtils, type LineBasicMaterial } from 'three';
import { orreryMoonOrbitRadius, orreryMoonHitRadius } from '../../astronomy/moonSpacing';
import { moonVisualRadius } from '../../utils/moonFraming';
import { useContext, useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import './SceneLabels.css';
import { Color, Vector3, SphereGeometry, type Group, type Mesh, type MeshStandardMaterial, type BufferGeometry } from 'three';
import type { Moon } from '../../types/celestialBody';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { usePlanetTexture, useLunarSlopes } from '../../utils/textures';
import { setMoonPosition } from '../../utils/planetPositions';
import { useGraphicsQuality } from '../../performance/useGraphicsQuality';
import { useLabelBelow } from './useLabelBelow';
import { weldSeamNormals } from '../../utils/weldSeamNormals';
import { loadedEngine } from "../../astronomy/AstronomyService";
import { sampleGalileanOrbit } from '../../astronomy/galileanOrbit';
import { isSatellite } from '../../astronomy/telescope';
import { loadElements, sampleElements, moonOrbitPath, moonOrbitPoint, moonOrbitShape, moonSpinHours } from '../../astronomy/moonOrbitShape';
import { LUNAR_ORRERY_RADIUS, LUNAR_PATH_SEGMENTS, lunarOrreryPosition, nextLunarPathSample, sampleLunarOrreryPath, type LunarPathSample } from '../../astronomy/lunarOrrery';

const TWO_PI = Math.PI * 2;

// Same fallback colors as MoonOrbit.tsx
const MOON_COLORS: Record<string, string> = {
  moon: '#c8c8c0',
  phobos: '#8a7d6b', deimos: '#9e9282',
  io: '#d4b84a', europa: '#c4b699', ganymede: '#8a8478', callisto: '#5a5650', amalthea: '#b84030',
  himalia: '#8d8a86', valetudo: '#8a8782', carme: '#a3857a', pasiphae: '#88868a',
  titan: '#d4a850', enceladus: '#f0f0f0', mimas: '#d0d0d0', rhea: '#b8b4a8',
  dione: '#e0dcd0', tethys: '#e8e4d8', iapetus: '#6a4a30', hyperion: '#a89880',
  titania: '#a8b0b8', oberon: '#8a7e72', miranda: '#b0b8c0', ariel: '#c8d0d8', umbriel: '#606058',
  triton: '#c0b8a8', proteus: '#585858', nereid: '#787878',
  charon: '#9a9088', nix: '#e0dcd8', hydra: '#d8d4d0',
};

function seededRandom(seed: number) {
  let t = seed + 0x6D2B79F5;
  return () => {
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  }
  return h >>> 0;
}

function createIrregularGeometry(radius: number, moonId: string): SphereGeometry {
  const geo = new SphereGeometry(radius, 24, 24);
  const pos = geo.attributes.position;
  const rand = seededRandom(hashString(moonId));
  const stretchTheta = rand() * Math.PI * 2;
  const stretchPhi = Math.acos(2 * rand() - 1);
  const stretchAxis = {
    x: Math.sin(stretchPhi) * Math.cos(stretchTheta),
    y: Math.sin(stretchPhi) * Math.sin(stretchTheta),
    z: Math.cos(stretchPhi),
  };
  const stretchAmount = 0.2 + rand() * 0.25;
  const lobeCount = 3 + Math.floor(rand() * 2);
  const lobes: { x: number; y: number; z: number; strength: number; freq: number }[] = [];
  for (let i = 0; i < lobeCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    lobes.push({
      x: Math.sin(phi) * Math.cos(theta),
      y: Math.sin(phi) * Math.sin(theta),
      z: Math.cos(phi),
      strength: 0.08 + rand() * 0.14,
      freq: 1.2 + rand() * 1.0,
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

interface RealisticMoonOrbitProps {
  moon: Moon;
  teachingPhases?: boolean;
  showLabel?: boolean;
  onClick?: () => void;
  selected?: boolean;
}

export function RealisticMoonOrbit({ teachingPhases, moon, showLabel = true, onClick, selected = false }: RealisticMoonOrbitProps) {
  const groupRef = useRef<Group>(null);
  const pair = useContext(MeetingPair);
  const satellite=trio.findIndex(id=>id===moon.id);
  const opacity = !pair ? .12 : pairs[pair].some(id=>id===moon.id) ? .21
    : moon.id === thirdMoon[pair].toLowerCase() ? .15 : .018;
  const moonMeshRef = useRef<Mesh>(null);
  const worldPos = useRef(new Vector3());
  const pathMaterial = useRef<LineBasicMaterial>(null);
  const { timeRef, rate, engineReady, moonFrame } = useAstronomy();
  const isEarthMoon = moon.id === 'moon';
  const locating = useContext(EarthSiteContext)?.locate;
  const pathGeometry = useRef<BufferGeometry>(null);
  const lunarPathSample = useRef<LunarPathSample | null>(null);
  const lunarPositionTime = useRef<number | null>(null);
  const lunarPosition = useRef<[number, number, number]>([LUNAR_ORRERY_RADIUS, 0, 0]);
  const lunarPathPositions = useMemo(() => new Float32Array(isEarthMoon ? (LUNAR_PATH_SEGMENTS + 1) * 3 : 0), [isEarthMoon]);

  const radius = orreryMoonOrbitRadius(moon);
  const visualRadius = moonVisualRadius(moon.diameter, moon.id, 'orrery');
  const hitRadius = orreryMoonHitRadius(moon, visualRadius);
  const plane=useRef<Group>(null);
  const elements=useRef<DataView | undefined>(undefined);
  const lastDate=useRef<number | undefined>(undefined);
  const shape=useMemo(()=>moonOrbitShape(moon,'orrery'),[moon]);
  const pathPoints=useMemo(()=>moonOrbitPath(shape,radius),[shape,radius]);
  useEffect(()=>{
    if(isEarthMoon || isSatellite(moon.id))return;
    let alive=true;
    loadElements(moon.id).then(table=>{
      if(alive){elements.current=table;lastDate.current=undefined;}
    }).catch(error=>console.warn('Using reference orbit',moon.id,error));
    return ()=>{alive=false;elements.current=undefined};
  },[isEarthMoon,moon.id]);

  const { settings } = useGraphicsQuality();
  const relief = useLunarSlopes(moon.id==='moon' && !!(selected || teachingPhases));
  const diffuseMap = usePlanetTexture(moon.id, { detail: selected || teachingPhases, maxWidth: settings.bodyWidth });
  const moonColor = MOON_COLORS[moon.id] || '#aaaaaa';

  const tintColor = useMemo(() => {
    if (diffuseMap) {
      const c = new Color('#ffffff');
      c.lerp(new Color(moonColor), 0.2);
      return c;
    }
    return new Color(moonColor);
  }, [moonColor, diffuseMap]);

  useEffect(() => {
    if (moonMeshRef.current?.material) {
      const mat = moonMeshRef.current.material as MeshStandardMaterial;
      mat.map = diffuseMap;
      mat.needsUpdate = true;
    }
  }, [diffuseMap,relief]);

  const irregularGeo = useMemo(
    () => moon.shape === 'irregular' ? createIrregularGeometry(visualRadius, moon.id) : null,
    [moon.shape, moon.id, visualRadius],
  );
  const { pad, side, active: chart, indicate, leave, labelEvents } = useMoonTarget(moon.id, groupRef, visualRadius);
  const globe = useMemo(() => moon.id === 'ganymede' ? ganymedeBalance() : undefined, [moon.id]);
  const fill = chart || (selected && moon.id === 'titan');
  const labelRef = useLabelBelow(visualRadius, { above: side === 'above', irregularMesh: irregularGeo ? moonMeshRef : undefined });

  useFrame(({camera}, delta) => {
    if (!groupRef.current) return;

    // Compute orbital position from simulation time
    const simTime = timeRef.current;
    const shot = moonFrame?.current?.shot ?? 0;
    if (isEarthMoon) {
      if (!engineReady) return;
      if (lunarPositionTime.current === null || Math.abs(simTime - lunarPositionTime.current) >= 1000 || rate === 0 && simTime !== lunarPositionTime.current) {
        lunarPosition.current = lunarOrreryPosition(new Date(simTime));
        lunarPositionTime.current = simTime;
      }
      groupRef.current.position.set(...lunarPosition.current).multiplyScalar(lunarDistance(shot));
      if (!selected && pathGeometry.current) {
        const sample = nextLunarPathSample(lunarPathSample.current, simTime, performance.now(), rate === 0);
        if (sample) {
          const attribute = pathGeometry.current.attributes.position;
          attribute.array.set(sampleLunarOrreryPath(sample.epochMs));
          attribute.needsUpdate = true;
          pathGeometry.current.computeBoundingSphere();
          lunarPathSample.current = sample;
        }
      }
    } else if(plane.current && engineReady && lastDate.current!==simTime){
      lastDate.current=simTime;
      if (isSatellite(moon.id)) {
        sampleGalileanOrbit(shape, moon.id, simTime);
      } else {
        const { AstroTime } = loadedEngine();
        const jd=2451545+new AstroTime(new Date(simTime)).tt;
        sampleElements(shape,moon,jd,elements.current);
      }
      plane.current.quaternion.copy(shape.frame);
      const p=moonOrbitPoint(shape,radius,shape.mean,groupRef.current.position);
      if(moonMeshRef.current && !moon.chaoticRotation && !moon.rotationUnknown && moon.rotationPeriod===undefined)
        moonMeshRef.current.rotation.y=Math.atan2(-p.z,p.x);
      if(pathGeometry.current){
        moonOrbitPath(shape,radius,pathPoints);
        pathGeometry.current.attributes.position.needsUpdate=true;
        pathGeometry.current.computeBoundingSphere();
      }
    }

    if(satellite>=0 && engineReady && moonMeshRef.current){
      // Keep a faint fill under the guide ring, even in total eclipse.
      const mat=moonMeshRef.current.material as MeshStandardMaterial;
      const light=jovianLight(simTime).shadows[satellite].light;
      mat.color.copy(tintColor).multiplyScalar(.04+.96*light);
      mat.emissiveIntensity=fill ? .38*(.04+.96*light) : 0;
    }
    groupRef.current.getWorldPosition(worldPos.current);
    setMoonPosition(moon.id, worldPos.current.x, worldPos.current.y, worldPos.current.z);

    // Self-rotation — physically accurate, tied to sim time rate
    if (pathMaterial.current) pathMaterial.current.opacity = !isEarthMoon ? opacity * (camera.userData.skyGuides ?? 1) : teachingPhases
      ? .25 * (1 - MathUtils.smoothstep(shot, 1.1, 1.4)) * (1 - MathUtils.smoothstep(moonFrame?.current?.landing ?? 0, .12, .5)) : .06;
    if (moon.id === 'moon') moonMeshRef.current?.scale.setScalar(lunarSize(shot));
    if (moonMeshRef.current && isEarthMoon) {
      // Keep the same face toward Earth, including while scrubbing backwards.
      const p = groupRef.current.position;
      moonMeshRef.current.rotation.set(0, Math.atan2(p.z, -p.x), -Math.asin(p.y / p.length()), 'YXZ');
    } else if (moonMeshRef.current && rate !== 0 && (moon.chaoticRotation || moon.rotationUnknown || moon.rotationPeriod!==undefined)) {
      const simDelta = delta * rate; // sim-seconds this frame
      if (moon.chaoticRotation) {
        // Tumble about all three axes at the measured mean spin rate, in sim time.
        const seed = hashString(moon.id);
        const r1 = 0.2 + (seed % 100) / 500;
        const r2 = 0.15 + ((seed >> 8) % 100) / 400;
        const r3 = 0.1 + ((seed >> 16) % 100) / 600;
        const norm = Math.hypot(r1, r2, r3);
        const periodSec = (moon.tumblePeriod ?? moon.orbitalPeriod * 24) * 3600;
        const angle = simDelta * TWO_PI / periodSec;
        moonMeshRef.current.rotation.x += angle * r1 / norm;
        moonMeshRef.current.rotation.y += angle * r2 / norm;
        moonMeshRef.current.rotation.z += angle * r3 / norm;
      } else {
        const periodHours = moonSpinHours(moon);
        const periodSec = Math.abs(periodHours) * 3600;
        const angularVel = periodSec > 0 ? TWO_PI / periodSec : 0;
        const direction =
          (moon.rotationPeriod !== undefined && moon.rotationPeriod < 0)
            ? -1 : (moon.retrograde ? -1 : 1);
        moonMeshRef.current.rotation.y += simDelta * angularVel * direction;
      }
    }
  }, -2);

  // Apply after the flight camera updates. The ephemeris and orbit
  // radius remain untouched, including when a gesture interrupts ascent.
  useFrame(({ camera }) => {
    if (isEarthMoon && moonMeshRef.current && camera.userData.lunarScale !== undefined)
      moonMeshRef.current.scale.setScalar(camera.userData.lunarScale);
  }, -0.4);

  return (
    <group ref={plane} userData={{ satelliteId: moon.id }}>
      {/* Orbit ring */}
      {chart && !selected && (!isEarthMoon || engineReady) && (
        <MoonTrack id={moon.id} points={isEarthMoon ? lunarPathPositions : pathPoints} />
      )}
      {isEarthMoon ? <lineLoop visible={!selected && engineReady && !locating}>
        <bufferGeometry ref={pathGeometry}>
          <bufferAttribute attach="attributes-position" args={[lunarPathPositions, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#ffffff" transparent ref={pathMaterial} opacity={.06} depthWrite={false} />
      </lineLoop> : <lineLoop visible={!selected}>
        <bufferGeometry ref={pathGeometry}>
          <bufferAttribute attach="attributes-position" args={[pathPoints, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#ffffff" transparent ref={pathMaterial} opacity={0.12} depthWrite={false} />
      </lineLoop>}
      <group ref={groupRef} visible={!isEarthMoon || engineReady}>
        {chart && <MoonMarker id={moon.id} radius={visualRadius} />}
        <mesh
          ref={moonMeshRef}
          geometry={irregularGeo ?? undefined}
          onClick={(e) => { e.stopPropagation(); if (e.delta < 5) onClick?.(); }}
          onPointerDown={indicate}
          onPointerMove={indicate}
          onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
          onPointerOut={() => { leave(); document.body.style.cursor = ''; }}
        >
          {!irregularGeo && <sphereGeometry args={teachingPhases || selected ? [visualRadius, 128, 96] : [visualRadius, 24, 24]} />}
          <meshStandardMaterial
            {...globe}
            normalMap={relief}
            normalScale={[2.5,2.5]}
            map={diffuseMap}
            emissive={fill ? tintColor : '#000000'}
            emissiveMap={fill ? diffuseMap : null}
            emissiveIntensity={fill ? .38 : 0}
            color={tintColor}
            roughness={0.75}
            metalness={0}
          />
        </mesh>

        {moon.id === 'titan' && (selected || chart) && <TitanHaze mapped={!!diffuseMap} radius={visualRadius} selected={selected} />}

        {/* Enlarged invisible hit area */}
        <mesh
          ref={pad}
          userData={{ planetHitArea: chart, overview: chart }}
          visible={false}
          onClick={(e) => { e.stopPropagation(); if (e.delta < 5) onClick?.(); }}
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
