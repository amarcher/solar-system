import {earthWaterGLSL,useEarthWater} from './earthWater';
import { useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3, type Mesh, type Texture } from 'three';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { getHorizontalPosition } from '../../astronomy/AstronomyService';
import { skyDirection } from '../../astronomy/telescope';
import { departureBasis, departureView } from '../../sceneLayout/departure';
import { earthNightMap } from '../../data/textureManifest';
import { usePlanetTexture, useTexturePath } from '../../utils/textures';
import { useGraphicsQuality } from '../../performance/useGraphicsQuality';

// Trace the nearby Earth in its own unit-radius frame. Planetary distances
// in the Orrery are compressed, so its heliocentric Earth cannot supply
// the launch horizon. The destination is still drawn by the live Orrery.
const vertex = `
 varying vec2 slope;
 void main(){
   slope=position.xy/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
   gl_Position=vec4(position.xy,0.,1.);
 }
`;
export const limbVertex = `
  varying vec3 horizonRay;
  void main(){
    horizonRay=position;
    gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);
    gl_Position.z=gl_Position.w;
  }
`;
export const departureFragment = `
 #ifdef SPHERICAL_LAUNCH
 varying vec3 horizonRay;
 uniform bool marker;
 #else
 varying vec2 slope;
 #endif
 uniform vec3 up,forward,right,light;
 uniform float radius,pitch,progress;
 uniform sampler2D surfaceMap,cloudMap,lightMap;
 uniform vec3 ready;

 ${earthWaterGLSL}
 vec3 sampleGlobe(sampler2D layer,vec3 n){
   return globeSample(layer,n,0.);
 }
 void main(){
   #ifdef SPHERICAL_LAUNCH
   vec3 ray=normalize(right*horizonRay.x+up*horizonRay.y-forward*horizonRay.z);
   #else
   float c=cos(pitch),s=sin(pitch);
   vec3 ray=normalize(right*slope.x+forward*(c-s*slope.y)+up*(s+c*slope.y));
   #endif
   vec3 origin=up*radius;
   float closest=max(0.,-dot(origin,ray));
   vec3 tangent=origin+ray*closest;
   float miss=length(tangent)-1.;
   float aa=max(.00004,fwidth(miss));
   float disk=1.-smoothstep(-aa,aa,miss);
   vec3 n=normalize(tangent-ray*sqrt(max(0.,1.-dot(tangent,tangent))));
   // Clouds intersect a different shell so their motion separates from the ground.
   float shell=min(1.0015,radius-.00001);
   vec3 weather=normalize(tangent-ray*sqrt(max(0.,shell*shell-dot(tangent,tangent))));
   float day=smoothstep(-.12,.15,dot(n,light));
   float sunlight=max(0.,dot(n,light));
   float dusk=exp(-abs(dot(n,light))*12.);
   float twilight=exp(-abs(dot(normalize(tangent),light))*12.);
   float lit=smoothstep(-.16,.12,dot(normalize(tangent),light));

   vec3 land=mix(vec3(.025,.1,.22),sampleGlobe(surfaceMap,n),ready.x);
   float cloud=sqrt(sampleGlobe(cloudMap,weather).r)*ready.y;
   float water=sampleGlobe(waterMask,n).r;
   float shade=cloudShade(cloudMap,n,light,.0015,0.)*ready.y;
   float cities=pow(sampleGlobe(lightMap,n).r,.70)*ready.z;
   vec3 ground=land*(vec3(.018,.041,.092)+day*(.42+1.22*sunlight));
   ground*=1.-.47*shade;
   ground+=seaLight(n,light,-ray,n,water,land.r)*(1.-.92*shade);
   #ifdef SPHERICAL_LAUNCH
   // Fade in the finite-resolution light map above the first haze.
   cities*=smoothstep(.003,.085,radius-1.);
   #endif
   ground+=vec3(1.,.51,.16)*cities*2.5*(1.-day);
   vec3 ice=mix(vec3(.016,.028,.058),vec3(.66,.77,.94)*(.36+sunlight),day);
   ground=mix(ground,ice+vec3(.38,.098,.019)*dusk,cloud*.86);
   float grazing=pow(1.-clamp(dot(n,-ray),0.,1.),4.);
   vec3 blue=vec3(.07,.35,1.);
   vec3 gold=vec3(1.,.31,.05);
   vec3 scatter=mix(blue,gold,twilight);
   ground+=scatter*(.018+day*.53+dusk*.35)*grazing;

   // Thin limb above the ground, broader blue haze while still in the air.
   // Upward rays start inside the atmosphere. Their closest point
   // is the camera, so distance alone would draw a limb across the sky.
   float outside=max(0.,miss)+max(0.,dot(ray,up))*.25;
   float band=exp(-outside*105.);
   float veil=exp(-max(0.,radius-1.)*52.)*(1.-smoothstep(.05,.4,progress));
   float falloff=1.-smoothstep(.82,1.,progress);
   vec3 glow=scatter*(.085+lit*.82+twilight*.86)*band;
   glow+=vec3(.36,.84,1.)*(.10+.68*lit)*exp(-outside*500.);
   vec3 sky=mix(vec3(.004,.005,.014),vec3(.24,.52,1.),lit);
   float opacity=max(band,veil*(.58+.30*lit));
   vec3 air=sky*veil+glow/max(.01,opacity);
   // Retain the enhanced finder point through the first daylight frames.
   #ifndef SPHERICAL_LAUNCH
   air+=vec3(.65,.54,.39)*lit*veil*exp(-length(slope)*130.);
   #endif
   #ifdef SPHERICAL_LAUNCH
   if(marker){
     float angle=length(ray+up);
     #ifdef SKY_LIFT
     angle *= .033/max(.000001,12.*length(dFdy(ray)));
     #endif
     float ring=1.-smoothstep(.002,.006,abs(angle-.033));
     float pin=1.-smoothstep(.004,.009,angle);
     ground=mix(ground,vec3(1.,.54,.09),max(ring,pin));
   }
   #endif
   gl_FragColor=vec4(mix(air,ground,disk),mix(opacity,1.,disk)*falloff);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }
`;

export function EarthDeparture({ id, progress }: { id: string; progress: RefObject<number> }) {
  const { observer, engineReady, timeRef } = useAstronomy();
  const { settings } = useGraphicsQuality();
  const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const water = useEarthWater();
  const earth = usePlanetTexture('earth', { maxWidth: settings.bodyWidth });
  const clouds = useTexturePath('/textures/2k/earth_clouds.jpg');
  const lights = useTexturePath(!save && settings.bodyWidth >= 2048 ? earthNightMap.variants[0].path : '');
  const mesh = useRef<Mesh>(null);
  const sample = useRef({ time: NaN, altitude: 0, observer });
  const uniforms = useMemo(() => {
    const map = () => ({ value: null as Texture | null });
    const vec = () => ({ value: new Vector3() });
    return {
      waterMask: map(),
      waterReady: {value:0},
      surfaceMap: map(),
      cloudMap: map(),
      lightMap: map(),
      ready: vec(),
      up: vec(),
      forward: vec(),
      right: vec(),
      light: vec(),
      radius: { value: 1 },
      pitch: { value: 0 },
      progress: { value: 0 },
    };
  }, []);
  useFrame(({ gl }) => {
    const t = progress.current;
    mesh.current!.visible = engineReady && !gl.xr.isPresenting && t >= 0 && t < 1;
    if (!mesh.current!.visible) return;
    const state = sample.current;
    const u = (mesh.current!.material as import('three').ShaderMaterial).uniforms as typeof uniforms;
    if (
      observer !== state.observer ||
      !Number.isFinite(state.time) ||
      Math.abs(timeRef.current - state.time) > 2000
    ) {
      state.observer = observer;
      state.time = timeRef.current;
      const date = new Date(state.time);
      const target = skyDirection(id, date, observer);
      const basis = departureBasis(observer, target, getHorizontalPosition('sun', date, observer));
      state.altitude = basis.altitude;
      u.up.value.copy(basis.up);
      u.forward.value.copy(basis.forward);
      u.right.value.copy(basis.right);
      u.light.value.copy(basis.light);
    }
    const view = departureView(t, state.altitude);
    u.progress.value = t;
    u.radius.value = view.radius;
    u.pitch.value = view.pitch;
    u.waterMask.value = water;
    u.waterReady.value = Number(!!water);
    u.surfaceMap.value = earth;
    u.cloudMap.value = clouds;
    u.lightMap.value = lights;
    u.ready.value.set(Number(!!earth), Number(!!clouds), Number(!!lights));
  }, -0.4);
  return (
    <mesh ref={mesh} name="earth-departure" renderOrder={990} frustumCulled={false} raycast={() => {}}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        transparent
        depthTest={false}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={departureFragment}
      />
    </mesh>
  );
}
