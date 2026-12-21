import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { type Mesh, type ShaderMaterial, Vector3, Vector4 } from 'three';
import { solarShadow } from './solarShadow';
import type { LocalLight } from '../../features/pilot/localLight';
import { getPlanetPosition } from '../../utils/planetPositions';
import { moonFocusDistance } from '../../utils/moonFraming';

import { reportSpectrum, titanInfrared } from '../../utils/titanSpectrum';

// Cassini PIA06227 motivates the colours. The optical column and detached
// upper haze are illustrative. Zoom blends wavelengths, not physical air.
const vertex = `
varying vec3 eyePoint;
varying vec3 center;
varying vec3 north;
varying float radius;
void main(){
  eyePoint=(modelViewMatrix*vec4(position,1.)).xyz;
  center=modelViewMatrix[3].xyz;
  north=normalize(modelViewMatrix[1].xyz);
  radius=length(eyePoint-center)/1.10;
  gl_Position=projectionMatrix*vec4(eyePoint,1.);
}`;

const fragment = `
uniform vec3 sunlight;
uniform float infrared;
#ifdef FLIGHT_HAZE
uniform vec4 saturn;
${solarShadow}
#endif
varying vec3 eyePoint;
varying vec3 center;
varying vec3 north;
varying float radius;
void main(){
  vec3 ray=normalize(eyePoint);
  vec3 tangent=(ray*dot(center,ray)-center)/radius;
  float b=length(tangent);
  vec3 n=normalize(tangent-ray*sqrt(max(0.,1.-b*b)));
  float lat=dot(n,north);
  vec3 light=mat3(viewMatrix)*sunlight;
  float mu=dot(n,light);
  float day=smoothstep(-.31,.36,mu);
  float lit=.5*(mu+sqrt(mu*mu+.024));
  float brightness=.023+.16*day+.96*pow(lit,.76);
  #ifdef FLIGHT_HAZE
    // Match the globe's eclipse even when the haze obscures its surface.
    vec4 parent=vec4((viewMatrix*vec4(saturn.xyz,1.)).xyz,saturn.w);
    brightness=mix(.023,brightness,solarVisibility(parent,center+n*radius,light));
  #endif
  float limb=smoothstep(.58,1.04,b);
  float bands=.02*sin(lat*20.)+.013*sin(42.*lat+.8*sin(23.*lat));
  vec3 amber=mix(vec3(1.,.49,.135),vec3(.74,.365,.12),smoothstep(-.42,.44,lat));
  amber*=1.+bands-.16*smoothstep(.83,.99,abs(lat));
  float veil=exp(-max(0.,b-1.)*79.);
  float blue=smoothstep(.952,1.032,b);
  vec3 haze=mix(amber*(1.-.26*limb),vec3(.29,.49,.72),blue);
  float detached=exp(-abs(b-1.051)*180.);
  float column=1.-smoothstep(1.,1.095,b);
  float opacity=clamp(veil+.23*blue+.16*detached,0.,1.)*column;

  opacity*=mix(.995,.02,infrared);
  gl_FragColor=vec4(haze*brightness,opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export interface HeadsetSpectrum {
  infrared: boolean;
  reducedMotion: boolean;
  displayedIR: boolean;
  displayed: (infrared: boolean) => void;
}

export function TitanHaze({
  flight,
  headset,
  radius,
  selected,
  mapped,
}: {
  flight?: LocalLight;
  headset?: HeadsetSpectrum;
  radius: number;
  selected: boolean;
  mapped: boolean;
}) {
  const uniforms = useMemo(() => ({ sunlight: { value: new Vector3() }, saturn: { value: new Vector4() }, infrared: { value: 0 } }), []);
  const material = useRef<ShaderMaterial>(null);
  const shell = useRef<Mesh>(null);
  const center = useMemo(() => new Vector3(), []);
  const screen = selected && !headset && !flight;
  useEffect(() => {
    if (screen) return () => reportSpectrum(0);
  }, [screen]);
  useFrame(({ camera, size }, dt) => {
    if (!material.current) return;
    const values = material.current.uniforms;
    const light = values.sunlight.value;
    // In flight zoom is a camera move. Keep the visible spectrum through
    // ascent and descent, independent of the detail viewer's zoom control.
    if (flight) {
      light.copy(flight.sun);
      values.saturn.value.copy(flight.parent);
      values.infrared.value = 0;
      return;
    }
    const sun = getPlanetPosition('sun');
    const saturn = getPlanetPosition('saturn');
    light.set(0, 0, 0);
    if (sun) light.copy(sun);
    if (saturn) light.sub(saturn);
    light.normalize();
    // A single blend for both eyes. Physical head movement and resizing
    // the room model must never change the selected wavelength.
    if (headset) {
      const goal = Number(headset.infrared && mapped);
      const blend = values.infrared;
      const step = headset.reducedMotion ? 1 : Math.min(dt, .1) / .65;
      blend.value += Math.max(-step, Math.min(step, goal - blend.value));
      if (blend.value === goal && headset.displayedIR !== !!goal) {
        headset.displayed(!!goal);
      }
      return;
    }
    if (!selected || !shell.current) {
      values.infrared.value = 0;
      return;
    }
    shell.current.getWorldPosition(center);
    const fov = (2 * Math.atan(1 / camera.projectionMatrix.elements[5]) * 180) / Math.PI;
    const distance = camera.position.distanceTo(center);
    const zoom = moonFocusDistance(radius, fov, size.width, size.height) / distance;
    // Keep the haze until the surface image is actually available.
    values.infrared.value = mapped ? titanInfrared(zoom) : 0;
    center.project(camera);
    const centered = Math.abs(center.x) < 0.35 && Math.abs(center.y) < 0.35 && Math.abs(center.z) < 1;
    reportSpectrum(values.infrared.value, centered && zoom > 0.7 && (mapped || zoom <= 1.08));
  });
  return (
    <mesh name="Titan haze" ref={shell} raycast={() => null}>
      <sphereGeometry args={[radius * 1.1, 96, 64]} />
      <shaderMaterial
        key={flight ? 'flight' : 'viewer'}
        defines={flight ? { FLIGHT_HAZE: 1 } : {}}
        ref={material}
        transparent
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={fragment}
      />
    </mesh>
  );
}
