import { jovianClouds } from './jovianClouds';
import { useMemo, useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ringFrames } from '../../data/ringBands';
import { type Texture, Vector2, BackSide, Matrix3, Matrix4, Mesh, Vector4, Vector3 } from 'three';
import { cloudLayers, cloudUniforms } from './cloudLayers';
import type { CloudWorld } from './cloudWorld';
import type { LocalLight } from './localLight';

export function CloudDeck({
  sound, moving, lightning, rings,
  world,
  radius,
  lighting,
  paused,
}: {
  rings?: Texture;
  sound?: import('./cloudSound').CloudSound;
  lightning?: import('./lightning').JovianLightning;
  moving?: boolean;
  world: CloudWorld;
  radius: number;
  lighting: LocalLight;
  paused: boolean;
}) {
  const mesh = useRef<Mesh>(null);
  const listener = useMemo(()=>({rotation:new Matrix3(), relative:new Matrix4()}),[]);
  const defines = useMemo(() => rings ? { SATURN: 1 } : world === 'neptune' ? { NEPTUNE: 1 } : world === 'uranus' ? { SOLAR_GLINT: 1 } : {}, [rings, world]);
  const uniforms = useMemo(() => ({
    ...cloudUniforms(world),
    ...(rings && {
      ringBands: { value: rings },
      ringWindow: { value: new Vector2(ringFrames.saturn.inner, ringFrames.saturn.outer).divideScalar(ringFrames.saturn.radius) },
    }),
    eye: { value: new Vector3() },
    sun: { value: new Vector3() },
    seconds: { value: 0 },
    storm: { value: new Vector4(0,0,0,0) },
    opacity: { value: 0 },
  }), [world, rings]);
  useEffect(() => () => uniforms.field.value.dispose(), [uniforms]);
  useFrame(({ camera }, dt) => {
    const m = mesh.current;
    if (!m) return;
    const eye = m.worldToLocal(uniforms.eye.value.copy(camera.position)).divideScalar(radius);
    m.visible = eye.length() < 1.09;
    if (!m.visible) return;
    m.worldToLocal(uniforms.sun.value.copy(camera.position).add(lighting.sun))
      .addScaledVector(eye, -radius)
      .normalize();
    const material = m.material as import('three').ShaderMaterial;
    material.uniforms.opacity.value = Math.max(0, Math.min(1, (1.09 - eye.length()) / 0.057));
    if (!paused) material.uniforms.seconds.value += dt;
    if (!lightning) material.uniforms.storm.value.setW(0);
    if (sound || lightning) {
      listener.relative.copy(m.matrixWorld).invert().multiply(camera.matrixWorld);
      listener.rotation.setFromMatrix4(listener.relative.extractRotation(listener.relative));
      lightning?.sample(material.uniforms.storm.value,eye,listener.rotation,material.uniforms.seconds.value,paused);
      sound?.render(false,world,eye,material.uniforms.seconds.value,uniforms.field.value.image.data as Uint8Array,listener.rotation,!!moving);
    }
  });
  return (
    <mesh name={'weather-' + world} ref={mesh} renderOrder={20} raycast={() => {}}>
      <sphereGeometry args={[radius * 1.25, 48, 32]} />
      <shaderMaterial
        defines={defines}
        side={BackSide}
        transparent
        depthWrite={false}
        depthTest={false}
        uniforms={uniforms}
        vertexShader="varying vec3 point;void main(){point=normalize(position)*1.25;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
        fragmentShader={world === 'jupiter' ? jovianClouds : cloudLayers}
      />
    </mesh>
  );
}
