import { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Color, Vector2, Vector3, type MeshStandardMaterial } from 'three';
import type { Group, Scene } from 'three';
import { Html } from '@react-three/drei';
import type { NavigationState, Planet } from '../../types/celestialBody';
import { AstronomyCtx, useAstronomy } from '../../astronomy/useAstronomy';
import * as AstronomyService from '../../astronomy/AstronomyService';
import { moonlight } from '../../astronomy/moonlight';
import { SkyPointLight } from './SkyPointLight';
import { SkyPlanet } from './SkyPlanet';
import { isDiscPlanet, lunarFrame, discRadius } from '../../astronomy/telescope';
import { SkyGiant } from './SkyGiant';
import { MeteorTrails } from './MeteorTrails';
import { CelestialLayers } from './CelestialLayers';
import { usePlanetTexture } from '../../utils/textures';
import { displayAltitude } from '../../features/moonLab/skyline';
import { LocalHorizon } from '../../features/moonLab/LocalHorizon';
import { HorizonCompass } from './HorizonCompass';
import { LiftEarth } from './LiftEarth';
import { EarthHorizon } from './EarthHorizon';
import { setPlanetPosition } from '../../utils/planetPositions';
import { skyMarkers, type SkyPoint } from '../../astronomy/skyMarkers';
import { skyBodyColor } from '../../astronomy/skyFinder';
import './SceneLabels.css';

const DEG2RAD = Math.PI / 180;
const SKY_RADIUS = 150;

/** Minimum recompute interval in ms of simulation time. */
const RECOMPUTE_THRESHOLD_MS = 2000;

// Sky background by sun altitude: full night below -12° (astronomical-ish
// twilight), full day above +5°.
const NIGHT_SKY = new Color('#050510');
const TWILIGHT_SKY = new Color('#243054');
const DAY_SKY = new Color('#7fb2e6');

function applySkyBackground(scene: Scene, color: Color): () => void {
  const previousBackground = scene.background;
  scene.background = color;
  return () => {
    if (scene.background === color) scene.background = previousBackground;
  };
}

interface SkySceneProps {
  meteorNight?: import('../../astronomy/meteors').MeteorNight;
  lift?: import('../../sceneLayout/skyLift').SkyLift;
  selected?: string | null;
  planets: Planet[];
  nav: NavigationState;
  onPlanetClick: (planetId: string) => void;
  onMoonClick?: (planetId: string, moonId: string) => void;
  onSunClick?: () => void;
  showLabels: boolean;
  showConstellations: boolean;
}

/**
 * Convert altitude/azimuth to Cartesian position on the sky dome.
 * Azimuth: 0=N, 90=E, 180=S, 270=W (astronomy convention)
 * In our scene: -Z = North, +X = East
 */
function horizonToCartesian(altDeg: number, azDeg: number, radius: number): [number, number, number] {
  const alt = altDeg * DEG2RAD;
  const az = azDeg * DEG2RAD;
  const cosAlt = Math.cos(alt);
  return [
    radius * cosAlt * Math.sin(az),    // x = East
    radius * Math.sin(alt),             // y = Up
    -radius * cosAlt * Math.cos(az),    // z = -North (camera looks toward -z by default, but we want N = -z)
  ];
}

/**
 * Artistic footprint for picking and label placement at wide angles.
 */
function magToSize(name: string): number {
  const sizes: Record<string, number> = {
    sun: 3.0, moon: 2.5,
    venus: 1.2, jupiter: 1.0, mars: 0.9, saturn: 0.8,
    mercury: 0.6, uranus: 0.4, neptune: 0.3,
  };
  return sizes[name] ?? 0.5;
}

export function SkyScene(props: SkySceneProps) {
  const astronomy = useAstronomy();
  const start = props.meteorNight?.date.getTime();
  const replayClock = useRef(0);
  // The shared clock jumps synchronously. The canvas may still draw the
  // outgoing replay once before its replacement camera commits. Keep that
  // frame's stars, planets and trails together on the last replay instant.
  useFrame(() => {
    if (start === undefined) return;
    const now = astronomy.timeRef.current;
    if (now >= start && now < start + 3600000) replayClock.current = now;
  }, -5);
  return (
    <AstronomyCtx.Provider value={start === undefined ? astronomy : { ...astronomy, timeRef: replayClock }}>
      <SkyDome {...props} />
    </AstronomyCtx.Provider>
  );
}

function SkyDome({ meteorNight, lift, selected, planets, onSunClick, onPlanetClick, onMoonClick, showLabels, showConstellations }: SkySceneProps) {
  const { timeRef, observer, engineReady, moonFrame } = useAstronomy();
  const { scene } = useThree();
  const lastComputedTime = useRef(NaN);
  const lastObserver = useRef(observer);

  // Refs for body meshes — positions update imperatively in useFrame
  const bodyRefs = useRef<Map<string, Group>>(new Map());
  const sunRef = useRef<Group>(null);
  const sunlight = useRef<import("three").DirectionalLight>(null);
  const eclipse = useRef<ReturnType<typeof lunarFrame>['shadow']>(null);
  const moonLevel = useRef(0);
  const moonRef = useRef<Group>(null);
  const jovianMoons = useRef<Group>(null);

  // 0 = night, 1 = full day. Drives sky color and star/figure fading.
  const daylightRef = useRef(0);
  const surfaceDay = useRef(0);
  const skyColor = useRef(new Color().copy(NIGHT_SKY));

  // Which bodies are above the horizon — gates the HTML labels, which
  // (unlike the meshes) don't follow three.js visibility.
  const [aboveHorizon, setAboveHorizon] = useState<Set<string>>(() => new Set());

  // Own the scene background while sky mode is mounted.
  useEffect(() => applySkyBackground(scene, skyColor.current), [scene]);

  useFrame(({ camera }) => {
    if (!engineReady) return;

    const now = timeRef.current;
    const needsRecompute = !Number.isFinite(lastComputedTime.current) || Math.abs(now - lastComputedTime.current) > RECOMPUTE_THRESHOLD_MS / camera.zoom || lastObserver.current !== observer;

    // Update body positions in horizontal coords
    if (needsRecompute) {
      lastComputedTime.current = now;
      lastObserver.current = observer;
      const date = new Date(now);
      const nextAbove = new Set<string>();

      // Sun — its altitude also drives the day/night sky
      if (sunRef.current) {
        try {
          const hor = AstronomyService.getHorizontalPosition('sun', date, observer);
          const [x, y, z] = horizonToCartesian(hor.altitude, hor.azimuth, SKY_RADIUS * 0.95);
          sunRef.current.position.set(x, y, z);
          sunRef.current.userData.angularRadius = discRadius('sun', date, observer);
          sunRef.current.visible = hor.altitude > 0;
          if (sunRef.current.visible) nextAbove.add('sun');

          // Daylight: 0 below -12° sun altitude, 1 above +5°, smooth in between
          const night = AstronomyService.skyNightAltitude;
          const t = Math.min(1, Math.max(0, (hor.altitude - night) / (5 - night)));
          surfaceDay.current = t * t * (3 - 2 * t);
        } catch { /* ignore */ }
      }

      // The Moon — the body kids look for first
      if (moonRef.current) {
        try {
          const hor = AstronomyService.getHorizontalPosition('moon', date, observer);
          const elevation = moonFrame ? displayAltitude(hor.altitude, hor.azimuth, moonFrame.current?.riseAltitude) : hor.altitude;
          const [x, y, z] = horizonToCartesian(elevation, hor.azimuth, SKY_RADIUS * 0.93);
          moonRef.current.position.set(x, y, z);
          const frame = lunarFrame(date, observer, moonRef.current.position);
          eclipse.current = frame.shadow;
          moonLevel.current = moonlight(moonRef.current.position, frame);
          moonRef.current.quaternion.copy(frame.orientation);
          moonRef.current.userData.angularRadius = frame.radius;
          sunlight.current?.position.copy(frame.sunlight);
          // The local skyline masks the enlarged disk as it rises. Keep
          // drawing it until its upper edge clears the lowest ridge.
          moonRef.current.visible = hor.altitude > (moonFrame ? -6 : -frame.radius / DEG2RAD);
          moonRef.current.userData.altitude = hor.altitude;
          if (moonFrame ? moonRef.current.visible : hor.altitude > 0) nextAbove.add('moon');
        } catch { /* ignore */ }
      }

      // Planets
      for (const planet of planets) {
        const ref = bodyRefs.current.get(planet.id);
        if (!ref) continue;
        try {
          const hor = AstronomyService.getHorizontalPosition(planet.id, date, observer);
          const [x, y, z] = horizonToCartesian(hor.altitude, hor.azimuth, SKY_RADIUS * 0.9);
          ref.position.set(x, y, z);
          setPlanetPosition(planet.id, x, y, z);
          // Hide if below horizon
          ref.visible = hor.altitude > 0;
          if (ref.visible) nextAbove.add(planet.id);
        } catch {
          ref.visible = false;
        }
      }

      setAboveHorizon((prev) => {
        if (prev.size === nextAbove.size && [...nextAbove].every((id) => prev.has(id))) {
          return prev;
        }
        return nextAbove;
      });
    }

    // Blend the sky color toward the current daylight level every frame
    const d = daylightRef.current = surfaceDay.current * Math.max(0,1-(lift?.height??0)*5);
    if (d < 0.5) {
      skyColor.current.lerpColors(NIGHT_SKY, TWILIGHT_SKY, d * 2);
    } else {
      skyColor.current.lerpColors(TWILIGHT_SKY, DAY_SKY, (d - 0.5) * 2);
    }
  }, -2);

  const [telescope, setTelescope] = useState(false);
  const markers = useRef(new Map<string, HTMLButtonElement>());
  const projected = useRef(new Vector3());
  useFrame(({ camera, size }) => {
    if (!engineReady) return;
    if (moonFrame) {
      if (telescope) setTelescope(false);
      bodyRefs.current.forEach(group=>group.scale.setScalar(1));
      moonRef.current?.scale.setScalar(1);
      sunRef.current?.scale.setScalar(1);
      return;
    }
    if (telescope !== (camera.zoom >= 14)) setTelescope(camera.zoom >= 14);
    // Keep point markers legible as the field narrows. The enlarged Sun
    // and Moon resolve to their topocentric angular sizes as we zoom.
    const visible: SkyPoint[] = [];
    camera.updateMatrixWorld();
    const pixels = camera.projectionMatrix.elements[5] * size.height / 2;
    const measure = (id: string, group: Group | null) => {
      if (!group?.visible) return;
      const disc = id === 'sun' || id === 'moon';
      const resolved = telescope && selected === id && isDiscPlanet(id);
      const radius = (resolved && group.children[0]?.scale.x) || (telescope && group.userData.labelRadius) || magToSize(id);
      const distance = group.position.length();
      const actual = disc ? distance * group.userData.angularRadius / radius : 0;
      // Keep the real limb at first contact. Ease in the wide-view size
      // enhancement only after the disc clears the horizon.
      const boost = id === 'moon' ? Math.min(1, Math.max(0, (group.userData.altitude - .3) / 3)) : 1;
      const scale = actual + Math.max(0, 1 / camera.zoom - actual) * boost * boost * (3 - 2 * boost);
      group.scale.setScalar(scale);
      if (!showLabels) return;
      const pos = projected.current.copy(group.position).project(camera);
      if (pos.z > 1 || pos.z < -1) return;
      visible.push({id, x:(pos.x+1)*size.width/2, y:(1-pos.y)*size.height/2, radius:radius*scale*pixels/distance});
    };
    measure('sun',sunRef.current);
    measure('moon',moonRef.current);
    bodyRefs.current.forEach((group,id)=>measure(id,group));
    if (!showLabels) return;
    // Keep the planet labels out of the moons' tap areas, even when
    // satellites are too close together to fit a caption of their own.
    if (telescope && bodyRefs.current.get('jupiter')?.visible) {
      jovianMoons.current?.children.forEach(moon => {
        if (!moon.userData.pickable) return;
        const p = moon.getWorldPosition(projected.current).project(camera);
        if (p.z > 1 || p.z < -1) return;
        visible.push({ id:moon.name, x:(p.x+1)*size.width/2, y:(1-p.y)*size.height/2, radius:10, unlabelled:true });
      });
    }
    const offsets = skyMarkers(visible, size.width, size.height);
    markers.current.forEach((button,id) => {
      const shift = offsets.get(id);
      const gap=shift?Math.max(12,Math.ceil(visible.find(point=>point.id===id)?.radius ?? 0)+3):0;
      const key = shift ? shift.dx+','+shift.dy+','+gap : '';
      if ((button.dataset.offset ?? '') === key) return;
      if (!shift) {
        delete button.dataset.offset;
        button.style.transform = '';
        return;
      }
      const {dx,dy}=shift;
      button.dataset.offset = key;
      button.style.transform = 'translate('+dx+'px,'+dy+'px)';
      button.style.setProperty('--angle',Math.atan2(-dy,-dx)+'rad');
      button.style.setProperty('--length',Math.max(0,Math.hypot(dx,dy)-gap)+'px');
    });
  });

  const marker = (id: string, name: string, choose: () => void) => (
    <Html center style={{ pointerEvents:'none' }}>
      <button type="button" ref={el=>{if(el) markers.current.set(id,el); else markers.current.delete(id);}}
        className={'scene-label sky-marker' + (id === 'moon' || id === 'sun' ? '' : ' sky-marker--ring')}
        aria-label={'Explore '+name} style={{'--sky-marker-color':skyBodyColor(id)} as React.CSSProperties}
        onClick={e=>{e.stopPropagation(); choose();}}>
        <span className="sky-marker__name">{name}</span>
      </button>
    </Html>
  );

  const setBodyRef = (id: string) => (el: Group | null) => {
    if (el) bodyRefs.current.set(id, el);
    else bodyRefs.current.delete(id);
  };

  return (
    <>
      {meteorNight && !lift && <MeteorTrails daylight={daylightRef} night={meteorNight} clock={()=>timeRef.current}/>}
      <CelestialLayers key={lift?"above":"surface"} above={!!lift} frame="horizon" showConstellations={showConstellations} showNames={showLabels} dimRef={daylightRef} />

      {/* Sun */}
      <group ref={sunRef} onClick={(e) => { e.stopPropagation(); onSunClick?.(); }}>
        <mesh>
          <sphereGeometry args={[3, 96, 48]} />
          <meshBasicMaterial color="#fff8dd" />
        </mesh>
        {/* Sun glow */}
        <mesh>
          <sphereGeometry args={[5, 96, 48]} />
          <meshBasicMaterial color="#ffdd88" transparent opacity={0.15} depthWrite={false} />
        </mesh>
        {showLabels && aboveHorizon.has('sun') && marker('sun','Sun',()=>onSunClick?.())}
      </group>

      {/* The Moon */}
      <group ref={moonRef} name="Sky Moon">
        <group onClick={moonFrame ? undefined : e => { e.stopPropagation(); onMoonClick?.('earth', 'moon'); }}>
          <LocalMoon eclipse={eclipse} sky={skyColor} radius={moonFrame ? 6 : magToSize('moon')} />
        </group>
        {showLabels && aboveHorizon.has('moon') && marker('moon','the Moon',()=>onMoonClick?.('earth','moon'))}
      </group>

      {/* Planets as colored dots on the sky dome */}
      {planets.map((planet) => (
        <group key={planet.id} name={'Sky ' + planet.name} ref={setBodyRef(planet.id)}>
          {telescope && aboveHorizon.has(planet.id) && (planet.id === 'jupiter' || planet.id === 'saturn') ? (
            <SkyGiant
              id={planet.id}
              moonGroup={planet.id === 'jupiter' ? jovianMoons : undefined}
              focus={showLabels ? selected : null}
              select={() => onPlanetClick(planet.id)}
              selectMoon={id => onMoonClick?.('jupiter', id)}
            />
          ) : telescope && selected === planet.id && isDiscPlanet(planet.id) && aboveHorizon.has(planet.id) ? (
            <SkyPlanet id={planet.id} sky={skyColor} select={() => onPlanetClick(planet.id)} />
          ) : (
            <SkyPointLight id={planet.id} radius={magToSize(planet.id)} daylight={daylightRef}
              select={() => onPlanetClick(planet.id)} />
          )}
          {/* A ring and a real <button>: a planet is a few pixels wide among
              thousands of stars, so the marker is what makes it findable and tappable. */}
          {showLabels && aboveHorizon.has(planet.id) && marker(planet.id,planet.name,()=>onPlanetClick(planet.id))}
        </group>
      ))}

      {/* Horizon + compass */}
      {moonFrame ? <LocalHorizon daylight={daylightRef} /> : <EarthHorizon lift={lift} daylight={daylightRef} sun={sunRef} moon={moonRef} moonLevel={moonLevel} />}
      {lift && !moonFrame && <LiftEarth lift={lift} />}
      {!moonFrame && showLabels && <HorizonCompass />}

      {/* Parallel sunlight follows the apparent Sun even below the horizon. */}
      <directionalLight ref={sunlight} intensity={moonFrame ? 7 : 4} />
      <ambientLight intensity={0.055} />
    </>
  );
}

// Same apparent direction and sunlight as Sky, enlarged to read the phase.
function LocalMoon({ sky, radius, eclipse }: {
  sky: React.RefObject<Color>;
  radius: number;
  eclipse: React.RefObject<ReturnType<typeof lunarFrame>['shadow']>;
}) {
  const cone = useRef({
    offset: {value: new Vector3()},
    axis: {value: new Vector3()},
    radii: {value: new Vector2()},
  });
  const compile: MeshStandardMaterial['onBeforeCompile'] = shader => {
    shader.uniforms.earthOffset = cone.current.offset;
    shader.uniforms.earthAxis = cone.current.axis;
    shader.uniforms.earthRadii = cone.current.radii;
    shader.vertexShader = 'varying vec3 lunarPoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n lunarPoint = normal;');
    shader.fragmentShader = `
      varying vec3 lunarPoint;
      uniform vec3 earthOffset, earthAxis;
      uniform vec2 earthRadii;
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      if (earthRadii.y > 0.) {
        vec3 p = normalize(lunarPoint);
        float r = length(earthOffset + p - earthAxis * dot(earthAxis,p));
        // Approximate the visible fraction of the solar disc across
        // the penumbra. Refracted light is warmer deep in the umbra.
        float direct = smoothstep(earthRadii.x,earthRadii.y,r);
        float edge = smoothstep(earthRadii.x-1.65, earthRadii.x+.18, r);
        vec3 scattered = mix(vec3(.13,.023,.006),vec3(.43,.093,.026),edge*edge);
        // The direct renderer applies ACES to the material. Compensate
        // for its dark toe when the composer is disabled.
        #ifdef TONE_MAPPING
          scattered *= vec3(1.7,2.1,2.1);
        #endif
        scattered *= 1.-smoothstep(0.,.33,direct);
        vec3 light = mix(scattered,vec3(1.),direct);
        outgoingLight = (outgoingLight-totalEmissiveRadiance)*light + totalEmissiveRadiance;
      }
      #include <opaque_fragment>
    `);
  };
  const texture = usePlanetTexture('moon');
  const surface = useRef<MeshStandardMaterial>(null);
  useFrame(() => {
    const shadow = eclipse.current;
    if (shadow) {
      cone.current.offset.value.copy(shadow.offset);
      cone.current.axis.value.copy(shadow.axis);
      cone.current.radii.value.set(shadow.inner, shadow.outer);
    } else cone.current.radii.value.set(0,0);
    // Scattered daylight also lies in front of the unlit hemisphere.
    if (surface.current) surface.current.emissive.copy(sky.current);
  });
  return <mesh>
    <sphereGeometry args={[radius, 128, 80]} />
    <meshStandardMaterial onBeforeCompile={compile} key={texture?.uuid} ref={surface} map={texture} roughness={1} />
  </mesh>;
}
