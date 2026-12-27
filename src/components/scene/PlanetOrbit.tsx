import { CallistoArc } from '../../features/pilot/CallistoArc';
import { HeadsetTrack } from '../../sceneLayout/HeadsetTrack';
import { planetDisplayExtent } from '../../utils/planetExtent';
import { exploreGlobeScale, distantGlobeScale } from '../../sceneLayout/systemFraming';
import { resonanceGuides } from '../../features/pilot/resonanceGuides';
import { PullGuide } from '../../features/pilot/GravityMarkers';
import {Conjunctions} from '../../features/pilot/Conjunctions';
import type { ResonanceClock } from '../../features/pilot/alignment';
import {resonant,cycleSeconds} from '../../features/pilot/resonance';
import { ringSystem } from '../../astronomy/moonSpacing';
import { iceVolume } from '../../features/pilot/headsetIce';
import {localLight} from '../../features/pilot/localLight';
import type { Visit } from '../../features/visit/model';
import { useRef, useMemo, useEffect, useContext } from 'react';
import { EarthSiteContext } from './earthSiteContext';
import { useFrame } from '@react-three/fiber';
import { MathUtils, Vector3, type Group } from 'three';
import type { Moon, Planet } from '../../types/celestialBody';
import type { Mission } from '../../types/mission';
import { PlanetMesh } from './PlanetMesh';
import { MoonOrbit } from './MoonOrbit';
import { MissionTrajectory } from './MissionTrajectory';
import { useFocusedSpace } from '../../sceneLayout/useFocusedSpace';
import { applyFocusSpace } from '../../sceneLayout/focusedSpace';
import { HeliocentricOrbit } from '../../sceneLayout/HeliocentricOrbit';
import { setPlanetPosition } from '../../utils/planetPositions';

import { uranusSkySeason } from '../../features/pilot/ringSky';
import { shadowSeason } from '../../features/pilot/saturnShadow';

function startingAngle(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (Math.imul(31, hash) + id.charCodeAt(i)) | 0;
  }
  return ((hash >>> 0) / 4294967296) * Math.PI * 2;
}

interface PlanetOrbitProps {
  stormGuide?: import('../../features/pilot/stormGuide').StormGuide;
  headsetSpectrum?: import('./TitanHaze').HeadsetSpectrum;
  planet: Planet;
  overview?: boolean;
  visit?: Visit;
  rotationRef?: React.RefObject<import("three").Quaternion>;
  moons?: Moon[];
  missions?: Mission[];
  onClick?: () => void;
  onMoonClick?: (moonId: string) => void;
  /** If true, pause orbit animation (for reduced-motion or when focused) */
  paused?: boolean;
  showLabel?: boolean;
  showMoonLabels?: boolean;
  showMoons?: boolean;
  tideSource?: import('../../features/pilot/tideSource').TideSource;
  tidalArrows?: boolean;
  acceleration?: boolean;
  pullPair?: import('../../features/pilot/pullGuide').PullPair;
  showResonance?:boolean;
  roomPlumePaths?: boolean;
  roomSite?: string;
  roomLift?: { readonly ink: number };
  roomDisk?: import('../../features/pilot/jupiterDisk').JupiterDisk;
  roomFrame?: import('../../features/pilot/skyFrame').SkyFrame;
  roomSun?: Vector3;
  roomPass?: { id: number; bearing: Vector3; sunlight: Vector3 };
  tideSound?: ReturnType<typeof import('../../features/pilot/tideSound').useTideSound>;
  alignmentClock?:ResonanceClock;
  circularOrbits?:boolean;
  /** Tabletop visibility aid in scene units. Never scale the moon system. */
  room?: {radiusBoost:number;arrival:number;background:import('../../sceneLayout/background').Background};
  roomAurora?: 'compare' | 'normal';
  selectedMoonId?: string;
  pointedIds?: string[];
  insideIo?: boolean;
  ioFlex?: boolean;
  ioMap?: React.RefObject<import('three').Points | null>;
  ioSpot?: number;
  /** False where something else takes the taps for the moons, as the headset view does. */
  moonsInteractive?: boolean;
  /** When false the whole orbit group is hidden (but stays mounted so the orbit angle persists). */
  visible?: boolean;
  hideGlobe?: boolean;
}

export function PlanetOrbit({ tideSound, roomAurora, insideIo, stormGuide, pointedIds, tideSource, tidalArrows, pullPair, acceleration, headsetSpectrum, overview, ioFlex, ioMap, ioSpot, roomPlumePaths, roomSite, roomLift, roomDisk, roomFrame, roomSun, roomPass, room, alignmentClock, showResonance, circularOrbits, rotationRef, visit, planet, moons = [], missions = [], onClick, onMoonClick, paused, showLabel = true, showMoonLabels = true, showMoons = false, selectedMoonId, moonsInteractive = true, hideGlobe = false, visible = true }: PlanetOrbitProps) {
  const space = useFocusedSpace();
  const locating = useContext(EarthSiteContext)?.locate;
  const globe = useRef<Group>(null);
  // The camera rig updates this radius at priority -1, before both the
  // shadow uniforms and the globe transform. Leave all satellite orbits alone.
  const disk = planet.id==='jupiter' ? roomDisk ?? visit?.pilot?.jupiterDisk : undefined;
  const cameraSpace = useRef(new Vector3());
  const inFlight = useRef(false);
  const track = useRef<import('three').LineBasicMaterial>(null);
  useFrame(({camera},dt) => {
    if (!globe.current) return;
    if (disk?.radius !== undefined) {
      globe.current.scale.setScalar(disk.radius / planet.visualRadius);
      return;
    }
    if (!room) {
      let scale = overview ? exploreGlobeScale(camera.position.length()) : space.background.scale(planet.id);
      if (visit?.pilot && !rotationRef && groupRef.current) {
        // The parent and all moon orbits retain their scale. Preserve
        // surface optics so a telescope can still enlarge a distant planet.
        const local = visit.view !== 'orbit' || !!visit.moonId;
        const depth = -cameraSpace.current.copy(groupRef.current.position).applyMatrix4(camera.matrixWorldInverse).z;
        scale = local ? 0.12 : distantGlobeScale(
          depth, planetDisplayExtent(planet), camera.projectionMatrix.elements, camera.userData.solarReveal ?? 0,
        );
      }
      const prev = globe.current.scale.x;
      const immediate = !inFlight.current || !visit || visit.pilot?.instant || paused || Math.abs(prev - scale) < 0.001;
      if (prev !== scale) globe.current.scale.setScalar(immediate ? scale : MathUtils.damp(prev, scale, 6, dt));
      inFlight.current = !!visit?.pilot;
      return;
    }
    if (!track.current) return;
    globe.current.scale.setScalar((1 + room.radiusBoost / planet.visualRadius) * room.background.scale(planet.id));
    const start = planet.orbitRadius * .028;
    track.current.opacity = Math.min(.25, .5 * room.radiusBoost) * MathUtils.smoothstep(room.arrival, start, start + .7);
    track.current.visible = track.current.opacity > .005;
  });
  const groupRef = useRef<Group>(null);
  const resonance = planet.id==='jupiter' && showMoons && (showResonance || (visit?.pilot?.resonance && visit.view==='orbit'));
  // On descent keep the three orbital phases, without the diagram,
  // stretched globes or filtering out the other moons in the local sky.
  const surfaceClock = planet.id === 'jupiter' && showMoons
    ? (roomSite ? alignmentClock : visit?.pilot?.surfaceClock)
    : undefined;
  const showingTides = room ? tidalArrows : visit?.pilot?.tidalArrows;
  const countFocus = room ? selectedMoonId : visit?.moonId;
  const attraction = pullPair ?? visit?.pilot?.pullPair;
  const guides = useMemo(() => resonance ? resonanceGuides() : undefined, [resonance]);
  useFrame(() => guides?.update(planet.visualRadius + (room?.radiusBoost ?? 0)), -1.5);
  const phase = useRef(0);
  const clock = alignmentClock ?? visit?.pilot?.alignmentClock;
  const raw = useRef(new Vector3());
  const points = useMemo(() => {
    const values = new Float32Array(128 * 3);
    for (let i = 0; i < 128; i++) { values[i * 3] = Math.cos(i * Math.PI / 64) * planet.orbitRadius; values[i * 3 + 2] = Math.sin(i * Math.PI / 64) * planet.orbitRadius; }
    return values;
  }, [planet.orbitRadius]);
  useEffect(() => () => { space.raw.delete(planet.id); }, [space, planet.id]);
  const skyFrame = roomFrame ?? visit?.pilot?.skyFrame;
  const angleRef = useRef(startingAngle(planet.id));
  // Keep integrating the original orbit underneath the staged cloud visit.
  const stagedAngle = planet.id === 'saturn' && visit?.pilot?.place.ringShadow
    ? shadowSeason(planet.axialTilt)
    : planet.id === 'uranus' && visit?.pilot?.place.ringSky ? uranusSkySeason(planet.axialTilt) : undefined;

  const music = tideSound ?? visit?.pilot?.tideSound;
  useFrame(({gl, camera, size}, delta) => {
    if (music && resonance && clock) {
      const hidden = gl.xr.isPresenting && gl.xr.getSession()?.visibilityState !== 'visible';
      music.render(hidden || (visit?.pilot ? visit.paused : paused) || clock.held || clock.scrubbing,
        clock, camera, size.width, gl.xr.isPresenting ? gl.xr.getCamera().cameras : undefined);
    }
    guides?.fade(roomLift?.ink ?? visit?.pilot?.rise?.ink ?? 1, clock?.sweepPreview);
    // Under reduced motion the pilot holds the illustration until explicit
    // Resume. Only the three resonant moons should start moving then.
    if ((resonance || surfaceClock) && !(visit?.pilot ? visit.paused : paused)) {
      if (surfaceClock) surfaceClock.advance(delta);
      else if (clock) clock.advance(delta);
      else phase.current = (phase.current + Math.min(delta, .1)) % cycleSeconds;
    }
    if (!paused) {
      // Decreasing angle = counterclockwise from above, matching prograde
      // planet spin and the real solar system viewed from the north.
      // Keep the accelerated Explore year from sweeping the terminator
      // across Tycho during a single descent. Orbits continue to advance.
      const slowRotatorVisit = visit?.pilot && visit.view === 'sky' &&
        (visit.pilot.place.melas || visit.pilot.place.planet === 'mercury' || visit.pilot.place.planet === 'venus');
      const lunarVisit = visit?.pilot && visit.moonId === 'moon' &&
        (visit.view === 'orbit' || visit.pilot.place.feature === 'tycho');
      // The overview camera follows the Sun's bearing. Keep the plane
      // steady under the pointer while the visitor sets the moons' phase.
      // The hollow marker is the reference for an entire measured lap.
      // Hold Jupiter's accelerated year while this scale is on screen.
      const measuring = !countFocus && !visit?.pilot?.cinema && clock?.comparingCallisto();
      // An accelerated Jupiter year would swing the light away from
      // Europa during the transit. Keep the moons moving under a fixed Sun.
      const transitYear = planet.id === 'jupiter' && visit?.pilot?.place.ioPass;
      if (!(resonance && (clock?.scrubbing || measuring)) && !transitYear)
        angleRef.current -= delta * planet.orbitSpeed * (lunarVisit || slowRotatorVisit ? 0.15 : 1);
    }
    if (!paused && planet.id === 'jupiter') visit?.pilot?.cloudSky?.advance(delta);
    if (skyFrame) angleRef.current = skyFrame.angle(planet.id, angleRef.current);
    const angle = stagedAngle ?? angleRef.current;
    raw.current.set(Math.cos(angle) * planet.orbitRadius, 0, Math.sin(angle) * planet.orbitRadius);
    space.raw.set(planet.id, raw.current);
  }, -4);
  useFrame(() => {
    if (!groupRef.current) return;
    const position = applyFocusSpace(space, raw.current, groupRef.current.position);
    setPlanetPosition(planet.id, position.x, position.y, position.z);
  }, -3);

  // Frame the four largest satellites. Keep smaller bodies in the scene
  // without drawing a web of intersecting paths through the lesson.
  const major = useMemo(() => [...moons].sort((a,b) => b.diameter-a.diameter).slice(0,4), [moons]);
  const illuminated = (!!visit?.pilot || !!roomPass || !!roomSite || !!roomSun) && showMoons;
  // Materials retain their compiled uniform references while the cast of moons changes.
  // Keep the light and its caster uniforms alive through both transit
  // perspectives. Only the surface material uploads this small noise field.
  const usesIce = roomSite === 'europa' || !!roomPass;
  const ice = useMemo(() => usesIce ? iceVolume() : undefined, [usesIce]);
  useEffect(() => () => ice?.dispose(), [ice]);
  const lighting = useMemo(() => illuminated ? localLight(planet, ice) : undefined, [illuminated, planet, ice]);
  // The scripted crossing uses only the four sky-guide moons. Random
  // phases of enlarged minor moons could put a second disk in front of Io.
  const transitCast = visit?.pilot?.place.feature === 'io-transit' && planet.id === 'jupiter' ? major : moons;
  const casters = useMemo(() => resonance ? major.filter(m => resonant(m.id)) : major, [major, resonance]);
  const pass = planet.id === 'jupiter' ? roomPass?.id ?? visit?.pilot?.place.ioPass : undefined;
  useFrame(({camera})=>lighting?.update(casters, planet.id==='earth'?camera.userData.tychoDawn:undefined, !!pass, roomPass?.sunlight ?? roomSun, disk?.radius === undefined ? room?.radiusBoost : disk.radius - planet.visualRadius, disk),-.5);
  const spacing = visit && !ringSystem(planet.id) && major.length ? Math.min(1, 3.6*planet.visualRadius/Math.max(...major.map(m => m.orbitRadius), 0)) : 1;
  return (
    <group visible={visible}>
      {room && !showMoons && pointedIds?.includes(planet.id) && <HeadsetTrack id={planet.id} points={points} />}
      {room ? <lineLoop visible={!roomSite}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[points, 3]} /></bufferGeometry>
        <lineBasicMaterial ref={track} color="#cfe3ff" transparent depthWrite={false} toneMapped={false} />
      </lineLoop> : !visit && <HeliocentricOrbit id={planet.id} points={points} />}

      {/* Planet group (orbiting) */}
      <group ref={groupRef}>
        <group ref={globe} visible={!hideGlobe && !visit?.pilot?.aim.dated}>
        <PlanetMesh lightning={planet.id==='jupiter' ? visit?.pilot?.lightning : undefined} cloudFlight={!!visit?.pilot} cloudSound={visit?.pilot?.place.planet === planet.id ? visit.pilot.cloudSound : undefined} cruising={visit?.pilot?.aim.cruise?.moving} olympus={visit?.pilot?.place.olympus} melas={planet.id === 'mars' && visit?.pilot?.place.melas} stormGuide={planet.id==='jupiter' ? stormGuide ?? visit?.pilot?.stormGuide : undefined} skyFrame={planet.id==='jupiter'?skyFrame:undefined} lighting={lighting} rotationRef={rotationRef} timeScale={stagedAngle !== undefined ? 0 : rotationRef ? .68 : 1} teachingPhases={!!visit && showMoons} planet={planet} onClick={onClick} showLabel={showLabel} showMoons={showMoons} paused={paused} />

        </group>
        {/* Moons orbiting this planet */}
        {/* The conjunction beam can cover both gold arrows at the held stop. */}
        {guides && !showingTides && !visit?.pilot?.cinema && <Conjunctions guides={guides} gravity={!!attraction} clock={!countFocus && !roomSite ? clock : undefined}/>}
        {guides && clock && !roomSite && !countFocus && !visit?.pilot?.cinema &&
          <CallistoArc clock={clock} tilt={planet.axialTilt} spacing={spacing} />}
        {guides && attraction && !visit?.pilot?.cinema && <PullGuide acceleration={acceleration ?? visit?.pilot?.acceleration} pair={attraction} guides={guides} />}
        {showMoons && transitCast.filter(m=>!resonance || resonant(m.id)).map((moon) => (
          <MoonOrbit
            key={moon.id}
            moon={moon}
            pointed={pointedIds?.includes(moon.id)}
            disk={disk}
            skyFrame={skyFrame}
            headsetSpectrum={moon.id === 'titan' ? headsetSpectrum : undefined}
            guides={guides}
            countClock={resonance && !roomSite && !visit?.pilot?.cinema && !visit?.pilot?.hotSpot && (!countFocus || countFocus === moon.id) ? clock : undefined}
            showSweep={resonance && !(room ? selectedMoonId : visit?.moonId)}
            tideSource={room ? tideSource : !visit?.pilot?.cinema ? visit?.pilot?.tideSource : undefined}
            tidalArrows={room ? tidalArrows && selectedMoonId === moon.id
              : visit?.moonId === moon.id && visit?.pilot?.tidalArrows && !visit.pilot.cinema}
            tideReference={room
              ? !roomSite && selectedMoonId === moon.id && (moon.id !== 'io' || ioFlex || showingTides || !!clock?.ioExtreme)
              : visit?.moonId === moon.id && visit?.pilot?.tideReference && !visit.pilot.cinema}
            insideIo={moon.id==='io' && (room ? insideIo : visit?.pilot?.insideIo)}
            ioMap={ioMap}
            hotSpot={ioSpot ?? visit?.pilot?.hotSpot?.index}
            ioHeat={visit?.pilot?.ioHeat || (room && !roomSite && !ioFlex && selectedMoonId === 'io')}
            cycle={resonance ? clock ?? phase : surfaceClock}
            surfaceCycle={!!surfaceClock && !roomLift}
            circular={circularOrbits ?? visit?.pilot?.circular}
            tilt={planet.axialTilt}
            plumePaths={roomPlumePaths ?? visit?.pilot?.plumePaths}
            lighting={lighting}
            spacing={spacing}
            landing={roomSite === moon.id || visit?.moonId === moon.id || (!!visit?.pilot?.rise && moon.id==='europa')}
            parentRadius={visit ? planet.visualRadius : undefined}
            ioPass={pass}
            passDirection={roomPass?.bearing}
            startBearing={visit?.pilot?.iceShot && moon.id==='europa' ? -1.27 : visit?.pilot && moon.id==='moon' ? -2.36 : visit?.pilot?.transit && moon.id==='io' ? .43 :
              visit ? [.55,-1.12,2.4,1.09][major.indexOf(moon)] : undefined}
            onClick={() => onMoonClick?.(moon.id)}
            showLabel={showMoonLabels && (!visit || major.includes(moon))}
            // The transit has its own reduced-motion hold until explicit Play.
            paused={pass && visit ? visit.paused : paused}
            hidePath={(moon.id==='moon' && !!locating) || (!!roomSite && !roomLift) || visit && (visit.pilot?.cinema || (visit.pilot && !resonance && visit.pilot.place.feature !== 'io-transit' && visit.pilot.place.feature !== 'europa-eclipse' && visit.moonId===moon.id) || visit.view !== 'orbit' || (!ringSystem(planet.id) && !major.includes(moon)))}
            compareAurora={room ? roomAurora==='compare' : visit?.pilot?.compareAurora}
            aurora={moon.id === 'ganymede' && !resonance && (room ? !!roomAurora :
              visit ? visit.view === 'orbit' && visit.moonId === moon.id : selectedMoonId === moon.id)}
            selected={moon.id === selectedMoonId && !(resonance && visit?.pilot && !visit.moonId)}
            interactive={moonsInteractive}
          />
        ))}

        {/* Missions in flight from this planet */}
        {missions.map((mission) => (
          <MissionTrajectory key={mission.id} mission={mission} />
        ))}
      </group>
    </group>
  );
}
