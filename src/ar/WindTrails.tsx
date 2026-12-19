import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  DataTexture,
  Float32BufferAttribute,
  FloatType,
  InstancedBufferGeometry,
  RGFormat,
  Vector2,
} from 'three';
import { count, steps, tail, windPaths } from '../features/pilot/jovianWind';
import { stormScale } from '../features/pilot/stormScale';

// One instanced strip per trajectory. Share the angular paths with the
// screen renderer. Only elapsed time needs uploading each frame.
const vertex = `
uniform sampler2D tracks;
uniform float elapsed;
uniform vec2 perDegree;
uniform float travel;
varying vec2 at;
varying vec2 ribbon;
varying float strength;
void main() {
  float id = float(gl_InstanceID);
  float duration = ${steps - tail}. - mod(id,9.);
  float t = fract(elapsed*20./duration + id*.61803398875);
  float age = t*duration;
  ivec2 index = ivec2(int(age)+int(position.x),gl_InstanceID);
  vec2 a = texelFetch(tracks,index,0).xy;
  vec2 b = texelFetch(tracks,index+ivec2(1,0),0).xy;
  vec2 p = mix(a,b,fract(age));
  float along = position.x / ${tail}.;
  vec2 v = (b-a)*perDegree;
  vec2 normal = vec2(-v.y,v.x)/max(length(v),.0001);
  at = p*perDegree - vec2(travel*.5,0.);
  at += normal*position.y*mix(.002,.006,along);
  strength = min(1.,min(t,1.-t)*5.) * smoothstep(.0001,.002,length(v));
  ribbon = vec2(along,position.y);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(at,0.,1.);
}`;
const fragment = `
uniform vec2 extent;
varying vec2 at;
varying vec2 ribbon;
varying float strength;
void main() {
  if (any(greaterThan(abs(at),extent))) discard;
  float alpha = strength*ribbon.x*(1.-smoothstep(.25,1.,abs(ribbon.y)));
  gl_FragColor = vec4(1.,.96,.77,alpha);
  #include <colorspace_fragment>
}`;

export function WindTrails({
  grid,
  moving,
  width,
  height,
}: {
  grid: Uint8Array;
  moving: boolean;
  width: number;
  height: number;
}) {
  const geometry = useMemo(() => {
    const g = new InstancedBufferGeometry();
    const vertices = [],
      indices = [];
    for (let k = 0; k <= tail; k++) {
      const i = 2 * k;
      vertices.push(k, -1, 0, k, 1, 0);
      if (k < tail) indices.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
    }
    g.setAttribute('position', new Float32BufferAttribute(vertices, 3));
    g.setIndex(indices);
    g.instanceCount = count;
    return g;
  }, []);
  const uniforms = useMemo(() => {
    const { mapWidth, mapHeight, travel } = stormScale(width, height);
    const data = new DataTexture(windPaths(grid), steps + 1, count, RGFormat, FloatType);
    data.needsUpdate = true;
    return {
      tracks: { value: data },
      elapsed: { value: 0 },
      travel: { value: travel },
      perDegree: { value: new Vector2(mapWidth / 360, mapHeight / 180) },
      extent: { value: new Vector2(width / 2, height / 2) },
    };
  }, [width, height, grid]);
  useEffect(() => () => uniforms.tracks.value.dispose(), [uniforms]);
  useFrame((_, dt) => {
    if (moving) Object.assign(uniforms.elapsed, { value: uniforms.elapsed.value + Math.min(dt, 0.1) });
  });
  return (
    <mesh
      name="Hubble wind paths"
      position-z={0.0005}
      frustumCulled={false}
      geometry={geometry}
      raycast={() => {}}
    >
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={fragment}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}
