import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useEffect } from 'react';
import { CanvasTexture, MathUtils, Vector2, type Mesh, type Texture } from 'three';
import { surveyDuration, surveyPose, surveyTrace } from '../features/dragonfly/survey';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { reliefCrop, type CoastView } from './cassini';

// A square window in the original, unlabelled PIA17655. Keep the
// instrument pixels, the raised surface and the route registered.
function routePoint(seconds: number, target: Vector2) {
  const pose = surveyPose(seconds);
  const { x, y, size } = reliefCrop;
  return target.set((pose.x * 2746 - x) / size, 1 - (pose.y * 2687 - y) / size);
}

function routeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = reliefCrop.size;
  const pen = canvas.getContext('2d')!;
  for (const point of surveyTrace) pen.lineTo(point.x - reliefCrop.x, point.y - reliefCrop.y);
  pen.lineWidth = 3;
  pen.strokeStyle = 'white';
  pen.stroke();
  return new CanvasTexture(canvas);
}

const vertex = `
uniform sampler2D radar;
uniform float lift;
varying vec2 plate;
varying vec2 local;
varying vec3 face;
varying float land;
// Smoothed radar hues approximate a land mask. The height here is
// purely sculptural. Mip levels suppress scan stripes and grid lines.
float shore(vec2 p) {
  vec3 a=textureLod(radar,p,2.).rgb;
  return smoothstep(.012,.26,a.r-a.b+.12*a.r);
}
float hill(vec2 p) {
  vec3 broad=textureLod(radar,p,4.).rgb;
  return shore(p)*(.009+.058*broad.r+.015*textureLod(radar,p,2.6).r);
}
void main(){
  local=uv;
  plate=(vec2(1476.,568.)+uv*768.)/vec2(2746.,2687.);
  vec2 dx=vec2(4./2746.,0.);
  vec2 dy=vec2(0.,4./2687.);
  face=normalize(vec3(hill(plate-dx)-hill(plate+dx),hill(plate-dy)-hill(plate+dy),1.36*8./768.));
  land=shore(plate);
  vec3 p=position;
  p.z=lift*hill(plate);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;

const fragment = `
uniform sampler2D radar;
uniform sampler2D trace;
uniform float lift;
uniform vec2 marker;
uniform bool showPath, paused;
varying vec2 plate;
varying vec2 local;
varying vec3 face;
varying float land;
void main(){
  vec3 raw=texture2D(radar,plate).rgb;
  float light=max(0.,dot(normalize(face),normalize(vec3(-.52,.76,.44))));
  vec3 rock=vec3(.62,.32,.105)*(.13+.93*light)*(.5+.93*raw.r);
  // Break up the reflection with a fine stationary ripple field.
  float phase=local.y*524.+sin(local.x*64.+local.y*93.)*2.+raw.b*12.;
  float ripple=.5+.5*sin(phase)*(1.-smoothstep(1.1,3.14,fwidth(phase)));
  float beam=exp(-19.*abs(local.x-.47+.017*raw.b+.035*ripple));
  vec3 sea=vec3(.037,.023,.017)+vec3(.36,.205,.096)*beam*local.y*(.56+raw.b+.74*ripple);
  vec3 model=mix(sea,rock,smoothstep(.18,.78,land));
  vec3 ink=mix(raw,model,lift);
  if(showPath){
    float dotRadius=distance(local,marker);
    float path=texture2D(trace,local).a;
    ink=mix(ink,vec3(1.,.65,.21),path*.83);
    float r = paused ? .024 : .012;
    vec3 dark = vec3(.035,.02,.01);
    ink=mix(ink,dark,1.-smoothstep(r+.002,r+.005,dotRadius));
    ink=mix(ink,vec3(1.,.82,.39),1.-smoothstep(r-.003,r,dotRadius));
    if (paused) {
      vec2 d = (local-marker)/r;
      float triangle = max(-d.x-.28, abs(d.y)+.6*d.x-.32);
      ink=mix(ink,dark,1.-smoothstep(-.07,.07,triangle));
    }
  }
  gl_FragColor=vec4(ink,1.);
  #include <colorspace_fragment>
}`;

function advanceRoute(coast: CoastView, dt: number) {
  if (coast.mode !== 'survey' || coast.clock.value >= surveyDuration) return false;
  coast.clock.value = Math.min(surveyDuration, coast.clock.value + Math.min(0.08, dt));
  return coast.clock.value === surveyDuration;
}

export function KrakenRelief({
  map,
  coast,
  pointer,
  finish,
}: {
  map: Texture;
  coast: CoastView;
  pointer: {
    onPointerDown: (event: import('@react-three/fiber').ThreeEvent<PointerEvent>) => void;
    onPointerMove: (event: import('@react-three/fiber').ThreeEvent<PointerEvent>) => void;
  };
  finish: () => void;
}) {
  const mesh = useRef<Mesh>(null);
  const reduced = useReducedMotion();
  const uniforms = useMemo(
    () => ({
      radar: { value: map },
      trace: { value: routeTexture() },
      lift: { value: 0 },
      marker: { value: new Vector2() },
      showPath: { value: false },
      paused: { value: false },
    }),
    [map],
  );
  useEffect(() => () => uniforms.trace.value.dispose(), [uniforms]);
  useFrame((_, dt) => {
    const target = coast.mode === 'coast' ? 0 : 1;
    const material = mesh.current!.material as import('three').ShaderMaterial;
    const lift = material.uniforms.lift;
    lift.value = reduced ? target : MathUtils.damp(lift.value, target, 6, dt);
    if (Math.abs(lift.value - target) < 0.001) lift.value = target;
    mesh.current!.rotation.x = -0.79 * lift.value;
    mesh.current!.position.y = 0.025 * lift.value;
    if (advanceRoute(coast, dt)) finish();
    material.uniforms.showPath.value = coast.route;
    material.uniforms.paused.value = coast.mode !== 'survey';
    routePoint(coast.clock.value, material.uniforms.marker.value);
  });
  return (
    <mesh
      name="Kraken relief"
      ref={mesh}
      {...pointer}
    >
      <planeGeometry args={[1.36, 1.36, 192, 192]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={fragment}
        toneMapped={false}
      />
    </mesh>
  );
}
