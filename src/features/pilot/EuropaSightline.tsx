import type { RefObject } from 'react';
import type { ShadowMesh, SightlineMesh } from './ioTransit';
export function EuropaSightline({
  sightline,
  shadow,
  europaShadow,
}: {
  sightline: RefObject<SightlineMesh | null>;
  shadow: RefObject<ShadowMesh | null>;
  europaShadow: RefObject<ShadowMesh | null>;
}) {
  return (
    <>
      <mesh ref={sightline} name="Europa sightline" visible={false}>
        <coneGeometry args={[1, 1, 96, 1, true]} />
        <GuideMaterial />
      </mesh>
      <ShadowPath path={shadow} name="Io" />
      <ShadowPath path={europaShadow} name="Europa" />
    </>
  );
}

function ShadowPath({ path, name }: { path: RefObject<ShadowMesh | null>; name: string }) {
  return (
    <mesh ref={path} name={name + ' shadow path'} visible={false} raycast={() => {}}>
      <cylinderGeometry args={[1, 1, 1, 48, 1, true]} />
      <GuideMaterial shadow />
    </mesh>
  );
}

function GuideMaterial({ shadow = false }) {
  return (
    <shaderMaterial
      transparent
      depthWrite={false}
      toneMapped={false}
      uniforms={{ fade: { value: 0 }, shadowPath: { value: shadow } }}
      vertexShader={`
              varying float along;
              varying vec3 eye, face;
              void main() {
                vec4 p = modelViewMatrix * vec4(position, 1.);
                along = uv.y;
                eye = -p.xyz;
                face = normalMatrix * normal;
                gl_Position = projectionMatrix * p;
              }`}
      fragmentShader={`
              uniform float fade;
              uniform bool shadowPath;
              varying float along;
              varying vec3 eye, face;
              void main() {
                float rim = 1. - clamp(dot(normalize(eye), normalize(face)), 0., 1.);
                if (shadowPath) {
                  float edge = smoothstep(0., .12, along) * smoothstep(0., .12, 1. - along);
                  float density = .14 * (1. - rim) + .3 * pow(rim, 3.);
                  gl_FragColor = vec4(.42, .8, 1., density * edge * fade);
                  return;
                }
                float alpha = (.036 + .18 * pow(rim, 5.)) * smoothstep(.02, .44, along);
                gl_FragColor = vec4(1., .65, .27, alpha * fade);
              }`}
    />
  );
}
