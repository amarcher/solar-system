import { skyBlend } from '../../features/moonLab/scene';
import { useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3, type Group } from 'three';
import type { Moon, Planet } from '../../types/celestialBody';
import { PlanetMesh } from './PlanetMesh';
import { RealisticMoonOrbit } from './RealisticMoonOrbit';
import { setPlanetPosition } from '../../utils/planetPositions';
import { useAstronomy } from '../../astronomy/useAstronomy';
import * as AstronomyService from '../../astronomy/AstronomyService';
import { useFocusedSpace } from '../../sceneLayout/useFocusedSpace';
import { applyFocusSpace } from '../../sceneLayout/focusedSpace';
import { scaleAUVector } from '../../astronomy/realisticScale';

interface RealisticPlanetProps {
  stormGuide?: import('../../features/pilot/stormGuide').StormGuide;
  planet: Planet;
  teachingPhases?: boolean;
  moons?: Moon[];
  onClick?: () => void;
  onMoonClick?: (moonId: string) => void;
  showLabel?: boolean;
  showMoons?: boolean;
  showMoonLabels?: boolean;
  selectedMoonId?: string;
}

/** Minimum recompute interval in ms of simulation time. */
const RECOMPUTE_THRESHOLD_MS = 1000;

export function RealisticPlanet({ stormGuide, teachingPhases, planet, moons = [], onClick, onMoonClick, showLabel = true, showMoons = false, showMoonLabels = true, selectedMoonId }: RealisticPlanetProps) {
  const groupRef = useRef<Group>(null);
  const { timeRef, engineReady, rate, moonFrame } = useAstronomy();
  const lastComputedTime = useRef(-Infinity);
  const cachedPos = useRef(new Vector3());
  const space = useFocusedSpace();
  useEffect(() => () => { space.raw.delete(planet.id); }, [space, planet.id]);

  useFrame(() => {
    if (!groupRef.current || !engineReady) return;

    const now = timeRef.current;
    // Only recompute when sim time has changed enough
    if (Math.abs(now - lastComputedTime.current) > RECOMPUTE_THRESHOLD_MS) {
      lastComputedTime.current = now;
      try {
        const helio = AstronomyService.getHeliocentricPosition(planet.id, new Date(now));
        const scenePos = scaleAUVector(
          helio.x,
          helio.z, // ecliptic z → scene y (for slight elevation)
          -helio.y, // ecliptic y → scene -z (top-down view: x-right, z-toward camera)
        );
        cachedPos.current.x = scenePos.x;
        cachedPos.current.y = scenePos.y;
        cachedPos.current.z = scenePos.z;
      } catch {
        // Body not supported (e.g. Ceres) — use artistic fallback position
      }
    }

    space.raw.set(planet.id, cachedPos.current);
  }, -4);
  useFrame(() => {
    if (!groupRef.current || !engineReady) return;
    const position = applyFocusSpace(space, cachedPos.current, groupRef.current.position);
    const earth = space.raw.get('earth');
    if (moonFrame && earth && planet.id !== 'earth') {
      // Keep each Orrery bearing, compressing the surrounding system radially
      // around Earth to frame the distant planets beyond the Moon's orbit.
      const separation = cachedPos.current.distanceTo(earth);
      const sky = skyBlend(moonFrame.current?.shot ?? 0);
      const reach = (3.1 + .14 * separation) * (1 + 9 * sky);
      position.subVectors(cachedPos.current, earth).setLength(reach)
        .addScaledVector(earth, space.scale).add(space.offset);
      groupRef.current.scale.setScalar(.15 * (1 + sky));
    } else {
      groupRef.current.scale.setScalar(1);
    }
    setPlanetPosition(planet.id, position.x, position.y, position.z);
  }, -3);

  useFrame(() => {
    if (groupRef.current && !moonFrame && !showMoons)
      groupRef.current.scale.setScalar(space.background.scale(planet.id));
  }, -0.3);

  return (
    <group ref={groupRef}>
      <PlanetMesh
        stormGuide={stormGuide}
        background={!!moonFrame && !teachingPhases}
        teachingPhases={teachingPhases}
        planet={planet}
        onClick={onClick}
        showLabel={showLabel}
        showMoons={showMoons}
        paused={rate === 0}
        timeScale={rate}
        useRealRotation
        timeRef={timeRef}
      />

      {showMoons && moons.map((moon) => (
        <RealisticMoonOrbit
          key={moon.id}
          teachingPhases={teachingPhases}
          moon={moon}
          onClick={() => onMoonClick?.(moon.id)}
          showLabel={showMoonLabels}
          selected={moon.id === selectedMoonId}
        />
      ))}
    </group>
  );
}
