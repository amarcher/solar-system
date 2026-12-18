import { useThree } from '@react-three/fiber';
import type { ObserverLocation } from '../../astronomy/types';
import { surfacePoint } from '../../astronomy/earthSite';

// Offset the quad in clip space so the mark stays fingertip-legible while
// zooming. Cull by the centre's local vertical so the disc stays whole
// on sloping ground and disappears on the far side.
export function EarthSitePin({ site, radius }: { site: ObserverLocation; radius: number }) {
  const { width, height } = useThree((s) => s.size);
  return (
    <mesh
      name="earth-site-pin"
      position={surfacePoint(site, radius * 1.004)}
      raycast={() => {}}
      renderOrder={50}
    >
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        transparent
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
        uniforms={{ vertical: { value: surfacePoint(site, 1) }, span: { value: [28 / width, 28 / height] } }}
        vertexShader={`
      varying vec2 p;
      uniform vec2 span;
      uniform vec3 vertical;
      void main(){
        p=position.xy;
        vec4 point=modelViewMatrix*vec4(0.,0.,0.,1.);
        gl_Position=projectionMatrix*point;
        if(dot(normalMatrix*vertical,point.xyz)>=0.)gl_Position=vec4(2.,2.,2.,1.);
        gl_Position.xy+=p*span*gl_Position.w;
      }
    `}
        fragmentShader={`
      varying vec2 p;
      void main(){
        float d=length(p);
        float ink=1.-smoothstep(.22,.29,d)+smoothstep(.54,.62,d)*(1.-smoothstep(.68,.75,d));
        gl_FragColor=vec4(mix(vec3(.013,.031,.061),vec3(1.,.84,.51),ink),1.-smoothstep(.72,.95,d));
      }
    `}
      />
    </mesh>
  );
}
