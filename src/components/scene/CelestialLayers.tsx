import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, Group, MathUtils, Matrix4, ShaderMaterial } from 'three';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { getCelestialRotation } from '../../astronomy/AstronomyService';
import { celestialRotationMatrix, type CelestialFrame } from '../../astronomy/celestialCoordinates';
import { useGraphicsQuality } from '../../performance/useGraphicsQuality';
import { useTexturePath } from '../../utils/textures';
import { RealisticStarField } from './RealisticStarField';
import { ConstellationLines } from './ConstellationLines';
import { celestialVertex, galaxyFragment } from './celestialShaders';

interface CelestialLayersProps {
  above?: boolean;
  frame: CelestialFrame;
  showConstellations: boolean;
  showNames: boolean;
  dimRef?: React.RefObject<number>;
}

export function MilkyWay({ dimRef, horizon = false, opacity = 0.3, system = false }: { system?: boolean; dimRef?: React.RefObject<number>; horizon?: boolean; opacity?: number }) {
  const { preference, settings } = useGraphicsQuality();
  const overview = useTexturePath('/textures/skybox/galaxy_milky_way_2k.jpg');
  const detail = useTexturePath(preference === 'detailed' && settings.skyWidth >= 4096
    ? '/textures/skybox/galaxy_milky_way_4k.jpg' : '');
  const texture = detail ?? overview;
  const material = useRef<ShaderMaterial>(null);
  // Three keeps the original uniform table after the first draw. Update
  // its entries in place when the detailed sky arrives after the overview.
  const [uniforms] = useState(() => ({
    uMap: { value: texture }, uWide: { value: system ? 1 : 0 },
    uOpacity: { value: opacity }, uHorizon: { value: horizon },
  }));
  useFrame(({ camera }) => {
    if (!material.current) return;
    const u = material.current.uniforms;
    u.uMap.value = texture;
    // At telescope magnification preserve the sky behind the planet's
    // unlit limb. A darker backdrop makes a thin crescent appear wider.
    const telescope = system && horizon ? MathUtils.smoothstep(camera.zoom, 14, 60) : 0;
    u.uWide.value = system ? 1 - telescope : 0;
    u.uHorizon.value = horizon;
    u.uOpacity.value = MathUtils.lerp(opacity, .3, telescope) * (1 - (dimRef?.current ?? 0));
  });
  if (!texture) return null;
  return (
    <mesh frustumCulled={false} renderOrder={-100} raycast={() => {}}>
      <sphereGeometry args={[200, 48, 24]} />
      <shaderMaterial ref={material} uniforms={uniforms} vertexShader={celestialVertex} fragmentShader={galaxyFragment}
        side={BackSide} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

// Shared exposure for the two system views. The galaxy supplies the
// unresolved light and the bright-star catalogue supplies the point sources.
export function SystemSky() {
  return (
    <>
      <MilkyWay system opacity={1} />
      <RealisticStarField system />
    </>
  );
}

// Explore flights and tabletop models share fixed ecliptic axes. Keep
// stars and galaxy registered even before the dated ephemeris loads.
export function FlightSky({ dimRef, headset = false, brightSurface = false }: { brightSurface?: boolean; dimRef?: React.RefObject<number>; headset?: boolean }) {
  // Keep the plume legible against the Milky Way. Ease the exposure
  // separately from the headset transition into and out of passthrough.
  const exposure = useRef(brightSurface ? .8 : 0);
  const dim = useRef(0);
  useFrame((_, dt) => {
    exposure.current = MathUtils.damp(exposure.current, brightSurface ? .8 : 0, 5, dt);
    dim.current = 1 - (1 - exposure.current) * (1 - (dimRef?.current ?? 0));
  }, -0.1);
  return (
    <group name="Flight sky" rotation={[-23.44 * Math.PI / 180, 0, 0]}>
      <MilkyWay dimRef={dim} opacity={headset ? 0.4 : 0.1} />
      <RealisticStarField dimRef={dim} sizeScale={headset ? 1 : 1.7} />
    </group>
  );
}

/** A common J2000 frame prevents drift between the image, stars and teaching lines. */
export function CelestialLayers({ above, frame, showConstellations, showNames, dimRef }: CelestialLayersProps) {
  const { moonFrame, engineReady, timeRef, observer } = useAstronomy();
  const group = useRef<Group>(null);
  const matrix = useMemo(() => new Matrix4(), []);
  const last = useRef({ time: NaN, latitude: NaN, longitude: NaN, elevation: NaN });
  useFrame(({ camera }) => {
    if (!group.current || !engineReady) return;
    // Geometry ignores translation in its shaders. Translation is still needed by HTML labels.
    group.current.position.copy(camera.position);
    const previous = last.current;
    const changed = observer.latitude !== previous.latitude || observer.longitude !== previous.longitude || observer.elevation !== previous.elevation;
    if (!Number.isFinite(previous.time) || changed || (frame === 'horizon' && Math.abs(timeRef.current - previous.time) >= 250)) {
      celestialRotationMatrix(getCelestialRotation(frame, new Date(timeRef.current), observer), frame, matrix);
      group.current.quaternion.setFromRotationMatrix(matrix);
      last.current = { time: timeRef.current, ...observer };
    }
    group.current.updateMatrixWorld(true);
  }, -1);
  return (
    <group ref={group} visible={engineReady}>
      {frame === 'ecliptic' && !moonFrame ? <SystemSky /> : (
        <>
          <MilkyWay system={!moonFrame && !above} opacity={moonFrame ? .055 : above ? .42 : 1} dimRef={dimRef} horizon={!above && frame === 'horizon'} />
          <RealisticStarField system={!moonFrame && !above} sizeScale={moonFrame || above ? 1.45 : 1} dimRef={dimRef} horizon={!above && frame === 'horizon'} />
        </>
      )}
      {showConstellations && <ConstellationLines showNames={showNames} dimRef={dimRef} horizon={!above && frame === 'horizon'} />}
    </group>
  );
}
