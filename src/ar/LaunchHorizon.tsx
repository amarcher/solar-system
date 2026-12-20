import {useEarthWater} from '../components/scene/earthWater';
import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, Vector3, type Mesh, type ShaderMaterial } from 'three';
import { departureFragment, limbVertex } from '../components/scene/EarthDeparture';
import { departureView } from '../sceneLayout/departure';
import { earthNightMap } from '../data/textureManifest';
import { usePlanetTexture, useTexturePath } from '../utils/textures';
import type { SkyAscent } from './skyAscent';

// Direction in the departing observatory's east/up/south axes. A sphere
// avoids projecting one eye's frustum into the other during head turns.
export function LaunchHorizon({ route }: { route: SkyAscent }) {
  const map = usePlanetTexture('earth');
  const water = useEarthWater();
  const cloud = useTexturePath('/textures/2k/earth_clouds.jpg');
  const lights = useTexturePath(earthNightMap.variants[0].path);
  const material = useRef<ShaderMaterial>(null);
  const finder = useRef<Mesh>(null);
  const halo = useMemo(() => ({ amount: { value: 0 } }), []);
  const [initial] = useState(route.progress);
  const uniforms = useMemo(() => {
    const { up, right, forward, light } = route.basis;
    return {
      up: { value: up },
      right: { value: right },
      forward: { value: forward },
      light: { value: light },
      waterMask: {value:null},
      waterReady: {value:0},
      surfaceMap: { value: null },
      cloudMap: { value: null },
      lightMap: { value: null },
      ready: { value: new Vector3() },
      marker: { value: false },
      // Returning starts high above the surface, even on the first frame
      // before the material ref has been assigned.
      progress: { value: initial },
      radius: { value: departureView(initial, 0).radius },
    };
  }, [route.basis, initial]);
  useFrame(() => {
    if (finder.current) {
      finder.current.position.copy(route.point);
      finder.current.visible = route.progress < 0.44 && route.id !== 'moon' && route.id !== 'sun';
      (finder.current.material as ShaderMaterial).uniforms.amount.value = 1 - route.progress / 0.44;
    }
    if (!material.current) return;
    const u = material.current.uniforms;
    // A late map must not replace the uniform table already bound to WebGL.
    u.waterMask.value = water;
    u.waterReady.value = Number(!!water);
    u.surfaceMap.value = map;
    u.cloudMap.value = cloud;
    u.lightMap.value = lights;
    u.ready.value.set(Number(!!map), Number(!!cloud), Number(!!lights));
    u.marker.value = route.marker;
    u.progress.value = route.progress;
    u.radius.value = departureView(route.progress, 0).radius;
  });
  return (
    <>
      <mesh name="Departing light" ref={finder} frustumCulled={false} raycast={() => {}} renderOrder={-1}>
        <planeGeometry args={[1, 1]} />
        <shaderMaterial
          uniforms={halo}
          depthTest={false}
          depthWrite={false}
          transparent
          vertexShader={`
         varying vec2 p;
         void main(){
           p=position.xy;
           vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
           eye.xy-=.08*eye.z*p;
           gl_Position=projectionMatrix*eye;
         }`}
          fragmentShader={`
         uniform float amount;
         varying vec2 p;
         void main(){
           gl_FragColor=vec4(1.,.9,.68,amount*(.82*exp(-110.*dot(p,p))+.18*exp(-20.*dot(p,p))));
           #include <colorspace_fragment>
         }`}
        />
      </mesh>
      <mesh
        name="Sky launch horizon"
        frustumCulled={false}
        rotation-y={route.yaw}
        raycast={() => {}}
        renderOrder={-2}
      >
        <sphereGeometry args={[1, 32, 16]} />
        <shaderMaterial
          ref={material}
          uniforms={uniforms}
          defines={{ SPHERICAL_LAUNCH: 1 }}
          side={BackSide}
          transparent
          depthWrite={false}
          vertexShader={limbVertex}
          fragmentShader={departureFragment}
        />
      </mesh>
    </>
  );
}
