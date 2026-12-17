import { useMemo, type RefObject } from 'react';
import { AdditiveBlending, DoubleSide, Vector2, Vector3, type Mesh, type ShaderMaterial } from 'three';
import { projectedStroke, type orbitRibbon } from './orbitRibbon';

function strokeUniforms(overlay: boolean, stereo: boolean) {
  return {
    focusPosition: { value: new Vector3() },
    clearance: { value: 0 },
    viewport: { value: new Vector2() },
    guideOpacity: { value: 1 },
    emphasis: { value: stereo ? 1 : 0 },
    stereo: { value: stereo },
    overlay: { value: overlay },
  };
}

const vertex = `
${projectedStroke}
attribute float side;
uniform float emphasis;
varying vec3 worldPosition;
varying float offset;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.);
  worldPosition = world.xyz;
  vec4 center = projectionMatrix * viewMatrix * world;
  offset = side * (1.6 + 1.7*emphasis);
  gl_Position = widenStroke(center, offset);
}`;
const fragment = `
uniform vec3 focusPosition;
uniform float clearance;
uniform bool overlay;
uniform float guideOpacity;
uniform float emphasis;
varying vec3 worldPosition;
varying float offset;
void main() {
 float fade = 1.0;
 if (clearance > 0.001) {
   vec3 toFocus = focusPosition - cameraPosition;
   vec3 ray = normalize(worldPosition - cameraPosition);
   float along = dot(toFocus, ray);
   // A distant foreground arc can project through the local system despite
   // never entering it in 3D. Protect that silhouette, not just its volume.
   if (length(toFocus) < clearance) fade = 0.0;
   else if (along > 0.0) fade = smoothstep(clearance, clearance * 1.25, length(toFocus - ray * along));
 }
 float d = offset * offset;
 vec3 idle = vec3(.042,.055,.074) * exp(-3.4*d);
 vec3 selected = vec3(1.,.64,.23) * (.72*exp(-2.1*d) + .045*exp(-.55*d));
 gl_FragColor = vec4(overlay ? selected : mix(idle, selected, emphasis) * fade * guideOpacity, overlay ? emphasis : 1.);
 #include <colorspace_fragment>
}`;

export function OrbitStroke({ name, shape, material, overlayMesh, stereo = false }: {
  name: string;
  shape: ReturnType<typeof orbitRibbon>;
  stereo?: boolean;
  material?: RefObject<ShaderMaterial | null>;
  overlayMesh?: RefObject<Mesh | null>;
}) {
  const uniforms = useMemo(() => strokeUniforms(stereo || !!overlayMesh, stereo), [overlayMesh, stereo]);
  return (
    <mesh name={name} ref={overlayMesh} visible={!overlayMesh} frustumCulled={!overlayMesh} raycast={() => {}}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[shape.positions, 3]} />
        <bufferAttribute attach="attributes-heading" args={[shape.tangents, 3]} />
        <bufferAttribute attach="attributes-side" args={[shape.sides, 1]} />
        <bufferAttribute attach="index" args={[shape.triangles, 1]} />
      </bufferGeometry>
      <shaderMaterial ref={material} uniforms={uniforms} vertexShader={vertex} fragmentShader={fragment}
        side={DoubleSide} forceSinglePass transparent blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
