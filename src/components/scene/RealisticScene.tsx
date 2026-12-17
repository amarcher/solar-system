import { useMemo } from 'react';
import type { Moon, NavigationState, Planet } from '../../types/celestialBody';
import type { Mission } from '../../types/mission';
import { SunMesh } from './Sun';
import { RealisticPlanet } from './RealisticPlanet';
import { CelestialLayers } from './CelestialLayers';
import { RealisticMissionTrajectory } from './RealisticMissionTrajectory';
import { DebrisBelts } from './DebrisBelts';
import { RubinAsteroids } from './RubinAsteroids';
import type { RubinAsteroid } from '../../data/rubinAsteroids';
import { useAstronomy } from '../../astronomy/useAstronomy';
import * as AstronomyService from '../../astronomy/AstronomyService';
import { scaleAUVector } from '../../astronomy/realisticScale';
import { HeliocentricOrbit } from '../../sceneLayout/HeliocentricOrbit';
import { HeliocentricOrigin } from '../../sceneLayout/HeliocentricOrigin';

const ORBIT_SAMPLE_EPOCH_MS = Date.now();

interface RealisticSceneProps {
  stormGuide?: import('../../features/pilot/stormGuide').StormGuide;
  planets: Planet[];
  moonsByPlanet: Record<string, Moon[]>;
  nav: NavigationState;
  onPlanetClick: (planetId: string) => void;
  onMoonClick: (planetId: string, moonId: string) => void;
  onSunClick: () => void;
  showLabels: boolean;
  teachingPhases?: boolean;
  showBelts?: boolean;
  showConstellations: boolean;
  activeMission?: Mission;
  paused?: boolean;
  rubin?: { asteroids: RubinAsteroid[]; selectedId: string | null; onSelect: (id: string) => void } | null;
}

/**
 * Faint orbit path for one planet, sampled from the real ephemeris over a
 * full orbital period and log-compressed like the planet positions. Computed
 * once when the astronomy engine is ready — orbits don't change meaningfully
 * within a session.
 */
function OrbitPath({ planet }: { planet: Planet }) {
  const { engineReady } = useAstronomy();

  const positions = useMemo(() => {
    if (!engineReady) return null;
    try {
      const SAMPLES = 192;
      const periodMs = planet.orbitalPeriod * 86_400_000;
      const pts = new Float32Array(SAMPLES * 3);
      for (let i = 0; i < SAMPLES; i++) {
        const date = new Date(ORBIT_SAMPLE_EPOCH_MS + (periodMs * i) / SAMPLES);
        const helio = AstronomyService.getHeliocentricPosition(planet.id, date);
        const p = scaleAUVector(helio.x, helio.z, -helio.y);
        pts[i * 3] = p.x;
        pts[i * 3 + 1] = p.y;
        pts[i * 3 + 2] = p.z;
      }
      return pts;
    } catch {
      return null; // body not supported by the ephemeris
    }
  }, [engineReady, planet]);

  if (!positions) return null;

  return <HeliocentricOrbit id={planet.id} points={positions} />;
}


export function RealisticScene({
  stormGuide,
  planets,
  moonsByPlanet,
  nav,
  onPlanetClick,
  onMoonClick,
  onSunClick,
  showLabels,
  showConstellations,
  teachingPhases = false,
  showBelts = false,
  activeMission,
  paused = false,
  rubin = null,
}: RealisticSceneProps) {
  const { engineReady } = useAstronomy();
  const isZoomedIn = nav.level === 'planet' || nav.level === 'moon' || nav.level === 'sun';
  // Keep the real solar-system geometry visible around a focused planet or
  // moon. This lets the camera reveal the Sun and neighboring bodies in their
  // actual relative directions while detail UI is open.
  const hidesSystemContext = nav.level === 'sun';
  const focusedPlanetId = (nav.level === 'planet' || nav.level === 'moon') ? nav.planetId : null;

  return (
    <>
      <CelestialLayers frame="ecliptic" showConstellations={!teachingPhases && showConstellations} showNames={showLabels} />
      {!teachingPhases && <HeliocentricOrigin>
        <SunMesh
          onClick={onSunClick}
          showLabel={showLabels && !isZoomedIn}
          paused={paused}
        />
      </HeliocentricOrigin>}

      {!teachingPhases && showBelts && !hidesSystemContext && !activeMission && <DebrisBelts paused={paused} showLabels={showLabels && !isZoomedIn} />}

      {/* Orbit paths preserve spatial context around a focused planet/moon. */}
      <group visible={!hidesSystemContext && !teachingPhases}>
        {planets.map((planet) => (
          <OrbitPath key={planet.id} planet={planet} />
        ))}
      </group>

      {/* Until the first ephemeris sample, every body's default transform
          would stack it at the origin and expose incorrect tap targets. */}
      {engineReady && planets.map((planet) => {
        const isFocused = focusedPlanetId === planet.id;
        // Hide Earth's moons when Artemis mission is active — it renders its own Moon
        const missionHidesMoons = activeMission?.frame.kind === 'planet-local'
          && activeMission.frame.planetId === planet.id;
        const isVisible = !hidesSystemContext || isFocused;
        return (
          <group key={planet.id} visible={isVisible}>
            <RealisticPlanet
              stormGuide={isFocused ? stormGuide : undefined}
              teachingPhases={teachingPhases && isFocused}
              planet={planet}
              moons={moonsByPlanet[planet.id] || []}
              onClick={isVisible ? () => onPlanetClick(planet.id) : undefined}
              onMoonClick={(moonId) => onMoonClick(planet.id, moonId)}
              showLabel={
                showLabels
                && (!isZoomedIn || isFocused)
              }
              showMoons={isFocused && !missionHidesMoons}
              showMoonLabels={showLabels}
              selectedMoonId={nav.level === 'moon' && isFocused ? nav.moonId : undefined}
            />
          </group>
        );
      })}

      {activeMission && (
        <RealisticMissionTrajectory mission={activeMission} />
      )}

      {!teachingPhases && rubin && !hidesSystemContext && (
        <RubinAsteroids
          asteroids={rubin.asteroids}
          selectedId={rubin.selectedId}
          showLabels={showLabels}
          onSelect={rubin.onSelect}
        />
      )}
    </>
  );
}
