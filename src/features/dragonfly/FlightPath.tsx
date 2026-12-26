import { pathPicker } from './scoutSeek';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, type ShaderMaterial, Vector3 } from 'three';
import { sampleScout, scoutFlight, scoutDuration, type ScoutFlight } from './scout';

// One double-sided strip for both the path and the moving height ruler.
// Expand each eye's silhouette in view space so the far arc stays legible.
const vertex = `
  attribute vec3 tangentDir;
  attribute vec3 station;
  uniform vec3 skid;
  uniform float height;
  varying vec3 mark;
  void main(){
    vec3 p = position;
    mark = station;
    if(station.y < 0.){
      p = skid;
      mark.x *= height;
      p.y += mark.x-height;
    }
    vec4 eye = modelViewMatrix*vec4(p,1.);
    vec3 tangent = mat3(modelViewMatrix)*tangentDir;
    vec3 side = cross(eye.xyz,tangent);
    float width = clamp(-eye.z*.0034, .012, .1);
    if(station.y < 0.) width *= 2.7;
    else if(station.y > 6. && station.y < 22.)
      width *= 1.+2.8*exp(-95.*pow(abs(mod(station.y+3.5,7.)-3.5),2.));
    eye.xyz += side/max(length(side),.0001)*station.z*width;
    gl_Position = projectionMatrix*eye;
  }
`;
const fragment = `
  varying vec3 mark;
  uniform float elapsed;
  uniform float height;
  void main(){
    bool ruler = mark.y < 0.;
    bool ahead = mark.y > elapsed;
    float edge = abs(mark.z);
    float alpha = 1.-smoothstep(.63,1.,edge);
    vec3 amber = vec3(1.,.77,.34);
    vec3 ink = vec3(.17,.068,.028);
    vec3 light = amber;
    if(ruler){
      float d = abs(fract(mark.x+.5)-.5);
      float tick = 1.-smoothstep(.62,1.,length(vec2(edge,d/.09)));
      alpha = max(.52*(1.-smoothstep(.19,.39,edge)),tick)*smoothstep(.05,.3,height);
      edge *= tick > 0. ? .74 : 2.;
      light = mix(amber,vec3(1.,1.,.94),tick);
    }else if(mark.y > 6. && mark.y < 22. && abs(mod(mark.y+3.5,7.)-3.5)<.13){
      light = vec3(1.,.88,.54);
    }else if(ahead){
      float d=abs(fract(mark.x/.58)-.5);
      alpha *= .76*(1.-smoothstep(.21,.33,d));
      light = vec3(.89,.97,1.);
    }
    gl_FragColor=vec4(mix(light,ink,smoothstep(.36,.7,edge)),alpha);
  }
`;

function strip(bearing: number) {
  const positions: number[] = [],
    tangents: number[] = [],
    stations: number[] = [],
    indices: number[] = [];
  const f = scoutFlight(bearing, true);
  const previous = new Vector3();
  const step = 0.05;
  let length = 0;
  function pair(p: Vector3, tangent: Vector3, d: number, t: number, connect: boolean) {
    const i = positions.length / 3;
    for (const side of [-1, 1]) {
      positions.push(p.x, p.y, p.z);
      tangents.push(tangent.x, tangent.y, tangent.z);
      stations.push(d, t, side);
    }
    if (connect) indices.push(i - 2, i - 1, i, i, i - 1, i + 1);
  }
  for (let i = 0; i <= scoutDuration / step; i++) {
    const t = i * step;
    const p = sampleScout(f, t).position.clone();
    if (i) length += previous.distanceTo(p);
    previous.copy(p);
    const a = sampleScout(f, t - step).position.clone();
    const tangent = sampleScout(f, t + step)
      .position.clone()
      .sub(a)
      .normalize();
    pair(p, tangent, length, t, i > 0);
  }
  for (const end of [0, 1]) pair(new Vector3(), new Vector3(0, 1, 0), end, -1, !!end);
  return {
    positions: new Float32Array(positions),
    tangents: new Float32Array(tangents),
    stations: new Float32Array(stations),
    indices: new Uint16Array(indices),
  };
}

export function ScoutGuide({ flight, dragTime }: { flight: ScoutFlight; dragTime: () => number | undefined }) {
  const pick = useMemo(() => pathPicker(dragTime), [dragTime]);
  const geometry = useMemo(() => strip(flight.bearing), [flight.bearing]);
  const uniforms = useMemo(
    () => ({
      elapsed: { value: 0 },
      skid: { value: new Vector3() },
      height: { value: 0 },
    }),
    [],
  );
  const material = useRef<ShaderMaterial>(null);
  useFrame(() => {
    const live = material.current?.uniforms;
    if (!live) return;
    live.elapsed.value = flight.seconds;
    live.skid.value.copy(flight.position);
    live.height.value = flight.height;
  }, -0.5);
  return (
    <mesh name="Dragonfly flight path" renderOrder={4} frustumCulled={false} raycast={pick}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[geometry.positions, 3]} />
        <bufferAttribute attach="attributes-tangentDir" args={[geometry.tangents, 3]} />
        <bufferAttribute attach="attributes-station" args={[geometry.stations, 3]} />
        <bufferAttribute attach="index" args={[geometry.indices, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={material}
        transparent
        depthWrite={false}
        forceSinglePass
        side={DoubleSide}
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={fragment}
      />
    </mesh>
  );
}
