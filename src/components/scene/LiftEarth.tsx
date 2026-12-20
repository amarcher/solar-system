import {useEarthWater} from './earthWater';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, Vector3, type ShaderMaterial } from 'three';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { getHorizontalPosition } from '../../astronomy/AstronomyService';
import { earthNightMap } from '../../data/textureManifest';
import { usePlanetTexture, useTexturePath } from '../../utils/textures';
import { useGraphicsQuality } from '../../performance/useGraphicsQuality';
import { departureBasis } from '../../sceneLayout/departure';
import { liftRadius, type SkyLift } from '../../sceneLayout/skyLift';
import { departureFragment, limbVertex } from './EarthDeparture';

export function LiftEarth({ lift }: { lift: SkyLift }) {
  const { timeRef, observer } = useAstronomy();
  const { settings } = useGraphicsQuality();
  const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const surface = usePlanetTexture('earth', { maxWidth: settings.bodyWidth });
  const water = useEarthWater();
  const cloud = useTexturePath('/textures/2k/earth_clouds.jpg');
  const lights = useTexturePath(!save && settings.bodyWidth >= 2048 ? earthNightMap.variants[0].path : '');
  const material = useRef<ShaderMaterial>(null);
  const sample = useRef(-Infinity);
  const uniforms = useMemo(
    () => ({
      up: { value: new Vector3() },
      right: { value: new Vector3() },
      forward: { value: new Vector3() },
      light: { value: new Vector3() },
      waterMask: {value:null},
      waterReady: {value:0},
      surfaceMap: { value: null },
      cloudMap: { value: null },
      lightMap: { value: null },
      marker: { value: false },
      progress: { value: 0 },
      radius: { value: 1 },
      ready: { value: new Vector3() },
    }),
    [],
  );
  useFrame(({ camera }) => {
    if (!material.current || !('fov' in camera)) return;
    const u = material.current.uniforms;
    if (Math.abs(timeRef.current - sample.current) > 2000) {
      sample.current = timeRef.current;
      const basis = departureBasis(
        observer,
        { azimuth: 0, altitude: 0 },
        getHorizontalPosition('sun', new Date(sample.current), observer),
      );
      for (const key of ['up', 'right', 'forward', 'light'] as const) u[key].value.copy(basis[key]);
    }
    u.radius.value = liftRadius(lift.height, camera.aspect, camera.fov);
    u.progress.value = lift.height * 0.7;
    u.waterMask.value = water;
    u.waterReady.value = Number(!!water);
    u.surfaceMap.value = surface;
    u.cloudMap.value = cloud;
    u.lightMap.value = lights;
    u.ready.value.set(+!!surface, +!!cloud, +!!lights);
    u.marker.value = lift.marker;
  });
  return (
    <mesh name="Earth below" frustumCulled={false} renderOrder={9} raycast={() => {}}>
      <sphereGeometry args={[1, 48, 32]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        defines={{ SPHERICAL_LAUNCH: 1, SKY_LIFT: 1 }}
        side={BackSide}
        transparent
        depthWrite={false}
        vertexShader={limbVertex}
        fragmentShader={departureFragment}
      />
    </mesh>
  );
}
