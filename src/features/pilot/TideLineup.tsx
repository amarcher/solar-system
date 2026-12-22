import { lapDial } from './lapDial';
import { dialRadius, dialWidth, placeDial, portraitDial, type PortraitDial } from './portraitDial';
import { IoHeat } from './IoHotSpots';
import { createPortal, useFrame } from '@react-three/fiber';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Vector3, Color, OrthographicCamera, Scene, type Mesh, type Group, type ShaderMaterial } from 'three';
import { ganymedeBalance } from '../../components/scene/ganymedeBalance';
import { usePlanetTexture } from '../../utils/textures';
import type { ResonanceClock } from './alignment';
import { beats, type ResonantMoon } from './resonance';
import { meanRadius } from './portraitGuide';
import { lineupMoons, tideLayout } from './tideLayout';

// A common orthographic side view isolates the shape of all three bodies.
// The small colored clocks show true orbital longitude, independent of the
// fixed lighting and chosen meridian of the comparison portraits.
const vertex = `
varying vec2 disk;
void main(){
 disk=position.xy;
 if(projectionMatrix[2][3]==0.){
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   return;
 }
 // In each XR eye the reference limb is the circle of tangency
 // from that eye to a sphere. Its plane lies r²/d nearer the eye.
 vec3 center=modelViewMatrix[3].xyz;
 float radius=length(modelViewMatrix[0].xyz);
 float distanceToEye=length(center);
 if(distanceToEye<=radius){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec3 normal=-center/distanceToEye;
 vec3 right=cross(normalize(modelViewMatrix[1].xyz),normal);
 if(dot(right,right)<.0001)right=cross(normal,modelViewMatrix[2].xyz);
 right=normalize(right);
 vec3 up=cross(normal,right);
 float sine=radius/distanceToEye;
 vec3 limb=center+normal*radius*sine;
 float span=radius*sqrt(1.-sine*sine);
 gl_Position=projectionMatrix*vec4(limb+span*(disk.x*right+disk.y*up),1.);
}`;
const fragment = `
varying vec2 disk;
uniform float angle, sweep, picked;
uniform float completed;
uniform float highlight;
uniform float turns;
${lapDial}
uniform vec3 tint;
uniform float pixel;
void main(){
 float d=length(disk);
 float a=atan(disk.y,disk.x);
 float edge=abs(d-1.)/pixel;
 float ref=(1.-smoothstep(.35,1.,edge))*smoothstep(-.35,.35,cos(48.*a));
 vec2 head=vec2(cos(angle),sin(angle))*${dialRadius};
 float gap=length(disk-head);
 float dotSize=max(2.5*pixel,abs(sweep)>.001 ? .046 : .034);
 float orb=1.-smoothstep(dotSize-pixel,dotSize+pixel,gap);
 float trail=mod(angle-a+6.2831853,6.2831853);
 float line=abs(d-${dialRadius})/pixel;
 float track=(1.-smoothstep(.15,1.1,line))*(.19+(abs(sweep)>.001 ? 0. : .75*exp(-1.8*trail)));
 float glow=.45*exp(-gap*gap/(dotSize*dotSize*4.));
 float opacity=max(.8*ref,max(track,orb+glow));
 // The small sockets fill only when a whole revolution has elapsed.
 // They count orbits even in the circular, steady-shape comparison.
 if(completed>=0. && disk.y< -1.02){
   for(int i=0;i<4;i++){
     float k=float(i);
     if(k>=turns)break;
     vec2 center=vec2(.166*(k-.5*(turns-1.)),-1.11);
     float r=length(disk-center);
     float aa=min(.024,pixel);
     float bead=1.-smoothstep(.052-aa,.052+aa,r);
     bead*=lapInk((disk-center)/.052,aa/.052,k);
     opacity=max(opacity,bead);
   }
 }
 // Strengthen the existing track and its moving marker without
 // introducing a second orbit or obscuring the reference sphere.
 float guide=highlight*(.87*(1.-smoothstep(.85,2.4,line))+.38*exp(-.027*line*line));
 // Leave a dark gap on either side so the moving dot stays legible.
 float clearance=smoothstep(1.55*dotSize,2.9*dotSize,gap);
 opacity=mix(opacity,max(.8*ref,orb+glow),highlight*(1.-clearance));
 opacity=max(opacity,guide*clearance);
 // Draw only the arc traversed since contact. Reverse the sense when
 // rewinding and keep a clear start mark even after a complete turn.
 if(abs(sweep)>.001){
   float travel=mod(sign(sweep)*(angle-a)+6.2831853,6.2831853);
   float ink=1.-smoothstep(abs(sweep)-pixel,abs(sweep)+pixel,travel);
   float stroke=1.-smoothstep(.017,.017+1.5*pixel,abs(d-${dialRadius}));
   vec2 start=vec2(cos(angle-sweep),sin(angle-sweep))*${dialRadius};
   float mark=1.-smoothstep(.028,.028+pixel,length(disk-start));
   opacity=max(opacity,max(ink*(stroke+.28*exp(-.04*line*line)),mark));
 }
 if(picked>.5){
   float tick=abs(sin(2.*(a-angle+sweep)));
   float notch=(1.-smoothstep(.013,.013+pixel*2.,tick))*(1.-smoothstep(.056,.056+pixel,abs(d-${dialRadius})));
   opacity=max(opacity,max(.86*notch,.24*exp(-.12*line*line)+.38*exp(-gap*gap/.016)));
 }
 if(opacity<.002)discard;
 gl_FragColor=vec4(mix(tint,vec3(1.),.4*orb+.24*ref),min(opacity,1.));
 #include <colorspace_fragment>
}`;
export function Portrait({ id, clock, cinema, heat, grab }: {
  id: ResonantMoon;
  clock: ResonanceClock;
  cinema: boolean;
  heat?: boolean;
  grab?: (id: ResonantMoon, tideMap?: Group, dial?: PortraitDial) => void;
}) {
  const group = useRef<Group>(null),
    globe = useRef<Mesh>(null);
  const dial = useRef<Group>(null);
  const eye = useMemo(() => new Vector3(), []);
  const reduced = useReducedMotion();
  useLayoutEffect(() => clock.stereo.bind('portrait', id, group.current!), [clock, id]);
  useEffect(() => () => clock.portraits.clear(), [clock, cinema]);
  const ink = useRef<ShaderMaterial>(null);
  const map = usePlanetTexture(id);
  const patch = useMemo(() => (id === 'ganymede' ? ganymedeBalance() : undefined), [id]);
  const uniforms = useMemo(
    () => ({ sweep: {value:0}, picked: {value:0}, highlight: {value:0}, completed: {value:-1}, progress: {value:0}, turns: {value:beats[id].turns}, angle: { value: 0 }, pixel: { value: 1 }, tint: { value: new Color(beats[id].color) } }),
    [id],
  );
  useFrame(({ size, camera }) => {
    const { x, y, radius } = tideLayout(size.width, size.height, id);
    const { angle, stretch } = clock.figures[id];
    const mix = clock.portraits.sizeMix(reduced);
    const factor = 1 + (meanRadius[id] / meanRadius.ganymede - 1) * mix;
    if (grab) group.current!.position.set((lineupMoons.indexOf(id) - 1) * 2.96, 0, 0);
    else group.current!.position.set(x - size.width / 2, size.height / 2 - y, 0);
    group.current!.scale.setScalar((grab ? 1 : radius) * factor);
    const length = 1 + (stretch - 1) * (1 - mix);
    const side = 1 / Math.sqrt(length);
    globe.current!.scale.set(length, side, side);
    if (dial.current && group.current) {
      placeDial(dial.current, group.current.worldToLocal(camera.getWorldPosition(eye)));
    }
    if (ink.current) {
      const picked = (clock.turning ?? clock.portraits.hover) === id;
      ink.current.uniforms.picked.value = picked ? 1 : 0;
      ink.current.uniforms.sweep.value = clock.turning ? clock.mapSweep(id) : 0;
      ink.current.uniforms.highlight.value = clock.portraits.strength(id, reduced, clock.stretchLight(id) * .76);
      ink.current.uniforms.completed.value = clock.completedOrbits(id);
      ink.current.uniforms.progress.value = clock.orbitProgress(id);
      ink.current.uniforms.angle.value = angle;
      ink.current.uniforms.pixel.value = (grab ? .014 : 1 / radius) / factor;
    }
  });
  return (
    <group ref={group}>
      <mesh ref={globe} name={'Tide portrait ' + id} onPointerDown={grab ? (event) => {
          event.stopPropagation();
          grab(id);
        } : undefined}>
        {heat && id === 'io' && <IoHeat radius={1} />}
        <sphereGeometry args={[1, 128, 96]} />
        <meshStandardMaterial
          key={map?.uuid ?? 'loading'}
          {...patch}
          map={map}
          color={map ? 'white' : beats[id].color}
          roughness={0.87}
        />
      </mesh>
      {grab && !cinema && (
        <group ref={dial} name={'Tide dial ' + id}>
          <mesh
            onPointerOver={() => { clock.portraits.pointAt(id); }}
            onPointerOut={() => { if (clock.portraits.hover === id) clock.portraits.pointAt(); }}
            onPointerDown={event => {
              const frame = dial.current;
              if (!frame?.visible) return;
              event.stopPropagation();
              const p = frame.worldToLocal(event.point.clone());
              grab(id, frame, portraitDial(clock, id, Math.atan2(p.y, p.x)));
            }}
          >
            <ringGeometry args={[dialRadius - dialWidth, dialRadius + dialWidth, 96]} />
            <meshBasicMaterial visible={false} />
          </mesh>
        </group>
      )}
      {!cinema && (
        <mesh pointerEvents="none" position-z={grab ? 0 : 1.4} name={'Tide clock ' + id}>
          <planeGeometry args={[2.78, 2.78]} />
          <shaderMaterial
            ref={ink}
            transparent
            depthTest={!grab}
            depthWrite={false}
            vertexShader={vertex}
            fragmentShader={fragment}
            uniforms={uniforms}
          />
        </mesh>
      )}
    </group>
  );
}
export function TideLineup({ clock, cinema, heat }: { clock: ResonanceClock; cinema: boolean; heat?: boolean }) {
  const stage = useMemo(() => new Scene(), []);
  const camera = useMemo(() => new OrthographicCamera(-1, 1, 1, -1, 0.1, 10000), []);
  useFrame(({ gl, size }) => {
    const { width, height } = size;
    Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 });
    camera.position.z = 4000;
    camera.updateProjectionMatrix();
    const clear = gl.autoClear;
    try {
      gl.autoClear = false;
      gl.clearDepth();
      gl.render(stage, camera);
    } finally {
      gl.autoClear = clear;
    }
  }, 3);
  return createPortal(
    <>
      <ambientLight intensity={0.46} color="#d5e0ff" />
      <directionalLight position={[-4, 3, 3]} intensity={4.2} color="#fff8ee" />
      {lineupMoons.map((id) => (
        <Portrait key={id} id={id} clock={clock} cinema={cinema} heat={heat} />
      ))}
    </>,
    stage,
  );
}
