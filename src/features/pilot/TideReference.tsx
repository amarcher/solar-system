import { useMemo } from 'react';

// Tangent circle of an equal-volume sphere as seen from the current eye.
// Compute in view space per eye, independent of the moon's changing ellipsoid.
// The dashes pass over the map where the surface extends past the reference.
const vertex = `
varying float phase;
void main() {
  vec3 center = modelViewMatrix[3].xyz;
  float r = length(modelViewMatrix[0].xyz);
  float d = max(length(center), r);
  vec3 n = center / d;
  vec3 u = normalize(cross(n, abs(n.y) < 0.98 ? vec3(0,1,0) : vec3(1,0,0)));
  vec3 v = cross(n,u);
  float ratio = r / d;
  vec3 point = center * (1.0 - ratio*ratio) +
    r * sqrt(max(0., 1. - ratio*ratio)) * (u * position.x + v * position.y);
  phase = position.z;
  gl_Position = projectionMatrix * vec4(point,1.);
}`;
const fragment = `
varying float phase;
void main() {
  float ink = smoothstep(-0.25, 0.25, cos(phase));
  gl_FragColor = vec4(1., .86, .56, ink * .93);
}`;

export function TideReference({ radius, name }: { radius: number; name: string }) {
  const points = useMemo(() => {
    const vertices = new Float32Array(385 * 3);
    for (let i = 0; i <= 384; i++) {
      const angle = (i * Math.PI * 2) / 384;
      vertices.set([Math.cos(angle), Math.sin(angle), angle * 48], i * 3);
    }
    return vertices;
  }, []);
  return (
    <lineLoop
      name={name + ' equal-volume reference'}
      scale={radius}
      frustumCulled={false}
      renderOrder={12}
      raycast={() => {}}
    >
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[points, 3]} />
      </bufferGeometry>
      <shaderMaterial
        vertexShader={vertex}
        fragmentShader={fragment}
        transparent
        depthWrite={false}
        depthTest={false}
      />
    </lineLoop>
  );
}
