import { moonVisualRadius } from '../../utils/moonFraming';
import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import './SceneLabels.css';
import { Color, Vector3, SphereGeometry } from 'three';
import type { Group, Mesh, MeshStandardMaterial } from 'three';
import type { Moon } from '../../types/celestialBody';
import { usePlanetTexture } from '../../utils/textures';
import { setMoonPosition } from '../../utils/planetPositions';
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
  moon: Moon;
  onClick?: () => void;
  showLabel?: boolean;
  paused?: boolean;
  selected?: boolean;
  /** False where something else takes the taps for this moon, as the headset view does. */
  interactive?: boolean;
}

const ignoreRaycast = () => null;

export function MoonOrbit({ moon, onClick, showLabel = true, paused = false, selected = false, interactive = true }: MoonOrbitProps) {
  const groupRef = useRef<Group>(null);
  const moonMeshRef = useRef<Mesh>(null);
  const angleRef = useRef((hashString(moon.id) / 4294967296) * Math.PI * 2);
  const { settings } = useGraphicsQuality();
  const diffuseMap = usePlanetTexture(moon.id, { detail: selected, maxWidth: settings.bodyWidth });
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
  }, [diffuseMap]);

  // Derive a visual radius from real diameter, clamped for visibility.
  // Divisor of 25000 keeps moons visually smaller than their parent planet
  // while still large enough to see and click.
  const visualRadius = moonVisualRadius(moon.diameter);

  const irregularGeo = useMemo(
    () => moon.shape === 'irregular' ? createIrregularGeometry(visualRadius, moon.id) : null,
    [moon.shape, moon.id, visualRadius],
  );
  const labelRef = useLabelBelow(visualRadius, { irregularMesh: irregularGeo ? moonMeshRef : undefined });

  // Orbit speed inversely proportional to orbital period, with a floor so
  // far-out moons still visibly travel (and visibly travel backwards).
  const orbitSpeed = moon.orbitalPeriod > 0 ? Math.max(0.5 / moon.orbitalPeriod, MIN_ORBIT_SPEED) : 0.3;
  const orbitDirection = moon.retrograde ? 1 : -1;

  const shape = useMemo(() => moonOrbitShape(moon), [moon]);
  const pathPoints = useMemo(() => shape && moonOrbitPath(shape, moon.orbitRadius), [shape, moon.orbitRadius]);

  const worldPos = useRef(new Vector3());

  useFrame((_, delta) => {
    if (!paused) {
      angleRef.current += delta * orbitSpeed * orbitDirection;
    }
    if (groupRef.current) {
      if (shape) {
        moonOrbitPoint(shape, moon.orbitRadius, angleRef.current, groupRef.current.position);
      } else {
        groupRef.current.position.x = Math.cos(angleRef.current) * moon.orbitRadius;
        groupRef.current.position.z = Math.sin(angleRef.current) * moon.orbitRadius;
      }
      // Broadcast world position (includes parent planet's position)
      groupRef.current.getWorldPosition(worldPos.current);
      setMoonPosition(moon.id, worldPos.current.x, worldPos.current.y, worldPos.current.z);
    }
    // Moon self-rotation
    if (!paused && moonMeshRef.current) {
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

  return (
    <>
      {/* Orbit ring */}
      {pathPoints ? <lineLoop visible={!selected}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[pathPoints, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#ffffff" transparent opacity={0.12} depthWrite={false} />
      </lineLoop> : <mesh rotation-x={Math.PI / 2} visible={!selected}>
        <ringGeometry args={[moon.orbitRadius - 0.01, moon.orbitRadius + 0.01, 64]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={0.04}
          depthWrite={false}
        />
      </mesh>}

      <group ref={groupRef}>
        <mesh
          ref={moonMeshRef}
          geometry={irregularGeo ?? undefined}
          raycast={interactive ? undefined : ignoreRaycast}
          onClick={(e) => { e.stopPropagation(); onClick?.(); }}
          onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
          onPointerOut={() => { document.body.style.cursor = ''; }}
        >
          {!irregularGeo && <sphereGeometry args={[visualRadius, 24, 24]} />}
          <meshStandardMaterial
            map={diffuseMap}
            color={tintColor}
            roughness={0.75}
            metalness={0}
          />
        </mesh>

        {/* Enlarged invisible hit area */}
        <mesh
          visible={false}
          raycast={interactive ? undefined : ignoreRaycast}
          onClick={(e) => { e.stopPropagation(); onClick?.(); }}
          onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
          onPointerOut={() => { document.body.style.cursor = ''; }}
        >
          <sphereGeometry args={[Math.max(visualRadius * 3, 0.3), 16, 16]} />
          <meshBasicMaterial />
        </mesh>

        {showLabel && (
          <group ref={labelRef}>
            <Html
              center
              style={{ pointerEvents: 'none' }}
            >
              <button
                type="button"
                className="scene-label scene-label--moon scene-label--below"
                aria-label={`Explore ${moon.name}`}
                onClick={(e) => { e.stopPropagation(); onClick?.(); }}
              >
                {moon.name}
              </button>
            </Html>
          </group>
        )}
      </group>
    </>
  );
}
