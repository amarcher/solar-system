import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, DoubleSide, type ShaderMaterial } from 'three';
import { useReducedMotion } from '../../hooks/useReducedMotion';

// Two thin curtains share a draw. The globe depth-tests the far side, including
// in stereo. Plane UVs wrap once per pole. All longitudinal harmonics close.
// Illustrative field lines, heights and timing. The ~2° excursion is inspired
// by Hubble's UV observations, not a reconstruction of the magnetic field.
const vertex = `
uniform float seconds;
uniform float magnification;
centroid varying vec4 curtain;
void main(){
  float pole = gl_InstanceID % 2 == 0 ? 1. : -1.;
  float a = uv.x * 6.2831853;
  float h = uv.y;
  float t = seconds * .48;
  float waves = .038*sin(3.*a + pole) + .015*sin(8.*a + t)
              + .009*sin(17.*a + 2.*sin(5.*a-t));
  // NASA's rounded rocking angles describe the total swing. Keep the
  // same field phase and folds in both cases. Start at maximum separation
  // so reduced-motion visitors also see the distinction.
  float gold = gl_InstanceID >= 4 ? 1. : 0.;
  float swing = radians(mix(1.,3.,gold))*cos(t)*magnification;
  float lat = pole*(.87 + waves - .041*h) + swing + .074*sin(a);
  float base = gl_InstanceID >= 2 ? 1. : 0.;
  lat += base*((h-.5)*mix(.14,.038,gold) + pole*.041*h);
  vec3 p = vec3(cos(lat)*cos(a),sin(lat),cos(lat)*sin(a));
  curtain = vec4(a,h,base,gold);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p*(1.003 + .16*h*(1.-base) + .026*h*gold),1.);
}`;

const fragment = `
uniform float seconds;
centroid varying vec4 curtain;
void main(){
  // At grazing angles an MSAA pixel center can lie outside the thin strip.
  // Sample inside coverage and bound the exponential to keep NaNs out of bloom.
  float h = clamp(curtain.y, 0., 1.);
  float t = seconds*.48;
  float a = curtain.x + .013*h;
  float fold = sin(5.*a + t) + .55*sin(13.*a - t);
  float thread = sin(97.*a + 5.*fold) * sin(43.*a - t);
  float light = .63 + .19*sin(4.*a-t) + .14*fold + .18*thread;
  float glow = exp(-h*(5.9 - 2.5*light)) * (1.-smoothstep(.55,1.,h));
  vec3 tint = mix(vec3(.27,1.,.93),vec3(.27,.28,1.),smoothstep(.04,.64,h));
  if(curtain.z>.5) glow = .52*exp(-42.*(h-.5)*(h-.5));
  gl_FragColor = vec4(tint, light*glow*smoothstep(0.,.08,h));
  if(curtain.w>.5){
    float dash = smoothstep(-.55,-.2,cos(40.*curtain.x));
    gl_FragColor = vec4(1.,.51,.06,dash*smoothstep(0.,.32,min(h,1.-h)));
  }
  #include <colorspace_fragment>
}`;

const initial = { seconds: { value: 0 }, magnification: { value: 1 } };

export function GanymedeAurora({
  radius,
  paused,
  compare,
}: {
  radius: number;
  paused: boolean;
  compare?: boolean;
}) {
  const reduced = useReducedMotion();
  const material = useRef<ShaderMaterial>(null);
  useFrame((_, dt) => {
    if (!material.current) return;
    const { seconds, magnification } = material.current.uniforms;
    const held = paused || reduced;
    const target = compare ? 3 : 1;
    if (!held) seconds.value += Math.min(dt, 0.1);
    magnification.value = held ? target : target + (magnification.value - target) * Math.exp(-dt * 8);
  });
  return (
    <instancedMesh
      args={[undefined, undefined, 6]}
      count={compare ? 6 : 4}
      scale={radius}
      name="ganymede-aurora"
      raycast={() => {}}
      frustumCulled={false}
    >
      <planeGeometry args={[1, 1, 256, 3]} />
      <shaderMaterial
        ref={material}
        uniforms={initial}
        vertexShader={vertex}
        fragmentShader={fragment}
        transparent
        forceSinglePass
        side={DoubleSide}
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </instancedMesh>
  );
}
