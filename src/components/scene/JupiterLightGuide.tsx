import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, Mesh, Quaternion, Vector3 } from 'three';
import { jovianLight, trio } from '../../astronomy/jovianLight';
import { referencePole } from '../../astronomy/moonOrbitShape';
import { orreryMoonOrbitRadius } from '../../astronomy/moonSpacing';
import { getMoonById } from '../../data/moons';
import { getPlanetPosition } from '../../utils/planetPositions';

const pole = referencePole('jupiter');
const world = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), pole);
const flat = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
const up = new Vector3(0, 1, 0);

// Top-down guide projected onto Jupiter’s equator. In the Orrery each
// orbit has a different distance scale. Match the angular width at all
// three tracks. Eclipse timing always uses the unscaled 3D positions.
export function JupiterLightGuide({ clock, table = false }: { clock: () => number; table?: boolean }) {
  const mesh = useRef<Mesh>(null);
  const { uniforms, extent } = useMemo(() => {
    const moons = trio.map((id) => getMoonById(id)!);
    const radii = moons.map((m) => (table ? m.distanceFromPlanet / 1070400 : orreryMoonOrbitRadius(m)));
    const widths = moons.map((m, i) => (radii[i] * 71492) / m.distanceFromPlanet);
    const extent = radii[2] * 1.29;
    return {
      extent,
      uniforms: {
        tracks: { value: new Vector3().fromArray(radii).divideScalar(extent) },
        halfWidth: { value: new Vector3().fromArray(widths).divideScalar(extent) },
      },
    };
  }, [table]);
  useFrame(({ gl }) => {
    const plane = mesh.current!;
    if (!table) {
      const center = getPlanetPosition('jupiter');
      plane.visible = !!center && !gl.domElement.closest('.app--cinema');
      if (!plane.visible || !center) return;
      plane.position.copy(center);
    }
    const sun = jovianLight(clock()).direction;
    plane.quaternion.setFromAxisAngle(up, Math.atan2(-sun.z, sun.x)).multiply(flat);
    if (!table) plane.quaternion.premultiply(world);
  });
  return (
    <mesh ref={mesh} name="Sunward and shadow directions" raycast={() => null}>
      <planeGeometry args={[2 * extent, 2 * extent]} />
      <shaderMaterial
        uniforms={uniforms}
        transparent
        depthWrite={false}
        side={DoubleSide}
        forceSinglePass
        vertexShader={`
        varying vec2 p;
        void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `}
        fragmentShader={`
        varying vec2 p;
        uniform vec3 tracks,halfWidth;
        void main(){
          float d=abs(p.x);
          // Ease into and out of the compressed region without a hard bend at Io.
          float t=clamp((d-tracks.x)/(tracks.z-tracks.x),0.,1.);
          float q=(tracks.y-tracks.x)/(tracks.z-tracks.x);
          float blend=smoothstep(0.,1.,t);
          float correction=halfWidth.y-mix(halfWidth.x,halfWidth.z,smoothstep(0.,1.,q));
          float w=mix(halfWidth.x,halfWidth.z,blend)+correction*pow(t*(1.-t)/(q*(1.-q)),2.);
          if(p.x>0.)w=halfWidth.x;
          float v=abs(p.y)/w;
          float fade=1.-smoothstep(.79,1.,d);
          float feather=max(.025,fwidth(v));
          float line=1.-smoothstep(0.,feather*1.45,abs(v-1.));
          float core=1.-smoothstep(.86,1.05,v);
          if(p.x<0.){
            gl_FragColor=vec4(.21,.36,.67,fade*(.14*core+.48*line+.11*exp(-abs(v-1.)*8.)));
          }else{
            float glow=exp(-v*v*.76);
            float rays=1.-smoothstep(0.,feather*1.2,min(v,abs(v-.64)));
            gl_FragColor=vec4(1.,.73,.34,fade*glow*(.10+.26*rays));
          }
        }
      `}
      />
    </mesh>
  );
}
