import { useMemo } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import { Matrix3, MathUtils, OrthographicCamera, Scene, Vector2, Vector3 } from 'three';
import { useLunarSlopes, usePlanetTexture, useTexturePath } from '../../utils/textures';
import { earthRadius, moonRadius, epoch, fromOrion, setTime, type OrionFlyby } from './orion';

// Trace two actual spheres from Orion, using the same camera on the browser
// canvas and on a stationary, binocularly comfortable window in the room.
const vertex = `
varying vec2 screen;
void main(){
 screen=uv*2.-1.;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragment = `
varying vec2 screen;
uniform mat3 lens,globe,luna;
uniform vec3 moon,earth,sun;
uniform sampler2D surfaceMap,clouds,rock,slopes;
uniform bool hasSlopes,hasLand,hasRock;
uniform vec2 field;
vec2 coord(vec3 n) {
 return vec2(.5+atan(-n.z,n.x)*.15915494,.5+asin(clamp(n.y,-1.,1.))*.31830989);
}
// Cross product avoids subtracting the squares of two large distances.
vec3 sphere(vec3 ray,vec3 center,out float coverage){
 vec3 b=cross(ray,center);
 float h=1.-dot(b,b);
 float aa=max(fwidth(h),.00002);
 coverage=smoothstep(-.5*aa,.5*aa,h)*step(0.,dot(center,ray));
 return normalize(cross(ray,b)-ray*sqrt(max(0.,h)));
}
void main(){
 vec3 ray=normalize(lens*vec3(screen*field,1.));
 float em,mm;
 vec3 en=sphere(ray,earth,em);
 vec3 mn=sphere(ray,moon,mm);
 vec3 color=vec3(.0002,.00035,.0007);
 if(em>0. && mm<1.){
   vec2 st=coord(globe*en);
   vec3 land=hasLand?texture2D(surfaceMap,st).rgb:vec3(.04,.16,.33);
   float cloud=pow(texture2D(clouds,st).r,.55);
   float light=dot(en,sun);
   float day=smoothstep(-.09,.09,light);
   float rim=pow(1.-max(0.,dot(en,-ray)),3.);
   vec3 sky=vec3(.14,.42,.96);
   vec3 lit=mix(land*vec3(.86,1.,1.25)+sky*.056,vec3(1.1),cloud);
   color=mix(color,vec3(.0005,.001,.002)+
      (lit*sqrt(max(0.,light))*1.6+sky*(rim*.78+.02))*day,em);
 }
 if(mm>0.){
   vec3 local=luna*mn;
   vec2 st=coord(local);
   vec3 albedo=hasRock?texture2D(rock,st).rgb:vec3(.31);
   vec3 normal=local;
   if(hasSlopes){
     vec2 slope=texture2D(slopes,st).rg*2.-1.;
     vec3 east=normalize(vec3(local.z,0.,-local.x));
     vec3 north=cross(local,east);
     normal=normalize(local+2.25*(east*slope.x+north*slope.y));
   }
   float light=dot(normal,luna*sun);
   float incidence=max(0.,light);
   float cosine=max(0.,dot(mn,-ray));
   float scatter=incidence/(.04+incidence+cosine);
   vec3 dust=pow(albedo,vec3(1.12))*vec3(1.,.91,.83);
   color=mix(color,dust*(.021+.21*incidence+.42*scatter),mm);
 }
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
}`;
const start = fromOrion(setTime);
const up = start.earth.clone().normalize().sub(start.moon.clone().normalize()).normalize();
const pole = new Vector3(0, 0.9175, 0.3978).normalize();
function Window({ view, ended, press }: { view: OrionFlyby; ended?: () => void; press?: () => void }) {
  const slopes = useLunarSlopes(true);
  const rock = usePlanetTexture('moon', { maxWidth: 4096 });
  const surfaceMap = usePlanetTexture('earth', { maxWidth: 4096 });
  const clouds = useTexturePath('/textures/2k/earth_clouds.jpg');
  const u = useMemo(
    () => ({
      hasLand: { value: !!surfaceMap },
      hasRock: { value: !!rock },
      slopes: { value: slopes },
      hasSlopes: { value: !!slopes },
      rock: { value: rock },
      surfaceMap: { value: surfaceMap },
      clouds: { value: clouds },
      earth: { value: new Vector3() },
      moon: { value: new Vector3() },
      sun: { value: new Vector3() },
      lens: { value: new Matrix3() },
      globe: { value: new Matrix3() },
      luna: { value: new Matrix3() },
      field: { value: new Vector2() },
    }),
    [rock, surfaceMap, clouds, slopes],
  );
  useFrame(({ size }, dt) => {
    const playing = view.playing;
    view.advance(dt);
    if (playing && !view.playing) ended?.();
    const state = fromOrion(view.seconds);
    u.earth.value.copy(state.earth).divideScalar(earthRadius);
    u.moon.value.copy(state.moon).divideScalar(moonRadius);
    u.sun.value.copy(state.sun);
    const days = (epoch + view.seconds * 1000 - Date.UTC(2000, 0, 1, 12)) / 86400000;
    const g = MathUtils.degToRad((280.46061837 + 360.98564736629 * days) % 360);
    u.globe.value.set(Math.cos(g), 0, -Math.sin(g), 0, 1, 0, Math.sin(g), 0, Math.cos(g));
    const face = state.earth.clone().sub(state.moon).projectOnPlane(pole).normalize();
    const west = face.clone().cross(pole);
    u.luna.value.set(face.x, face.y, face.z, pole.x, pole.y, pole.z, west.x, west.y, west.z);
    const aspect = view.room ? 1.6 : size.width / size.height;
    const gap = MathUtils.radToDeg(state.limb);
    const hidden = MathUtils.smoothstep(-gap, 1.1, 7.8);
    const wide = MathUtils.smoothstep(gap, 1, 18);
    const forward = state.earth
      .normalize()
      .lerp(state.moon.normalize(), hidden * 0.98 + wide * 0.46)
      .normalize();
    const right = forward.clone().cross(up).normalize();
    const vertical = right.clone().cross(forward);
    forward.applyAxisAngle(vertical, view.yaw);
    right.applyAxisAngle(vertical, view.yaw);
    forward.applyAxisAngle(right, view.pitch);
    vertical.applyAxisAngle(right, view.pitch);
    u.lens.value.set(
      right.x,
      vertical.x,
      forward.x,
      right.y,
      vertical.y,
      forward.y,
      right.z,
      vertical.z,
      forward.z,
    );
    const span = Math.tan(MathUtils.degToRad(2.15 + hidden * 14 + wide * 24)) / view.zoom;
    u.field.value.set(span * Math.max(aspect, 1),span * Math.max(1 / aspect, 1));
  });
  return (
    <mesh
      name="Orion window"
      frustumCulled={false}
      onPointerDown={
        press
          ? (e) => {
              e.stopPropagation();
              press();
            }
          : undefined
      }
    >
      <planeGeometry args={view.room ? [1.6, 1] : [2, 2]} />
      <shaderMaterial
        key={[rock?.uuid, surfaceMap?.uuid, clouds?.uuid, slopes?.uuid].join('/')}
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={u}
        toneMapped={false}
      />
    </mesh>
  );
}
export function OrionLayer({ view }: { view: OrionFlyby }) {
  const scene = useMemo(() => new Scene(), []);
  const camera = useMemo(() => {
    const eye = new OrthographicCamera(-1, 1, 1, -1, 0, 2);
    eye.position.z = 1;
    return eye;
  }, []);
  useFrame(({ gl }) => {
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(scene, camera);
  }, 10);
  return createPortal(<Window view={view} />, scene);
}
export { Window as RoomOrion };
