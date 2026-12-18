import { useMemo, useLayoutEffect, useRef } from 'react';
import { AdditiveBlending, type ShaderMaterial } from 'three';
import { ioSources } from './ioHeat';

// Inherit the globe's tidal distortion. Test visibility in view space
// per eye so even enlarged markers on the far hemisphere disappear.
export function IoHeat({
  radius,
  selected,
  mapRef,
}: {
  radius: number;
  selected?: number;
  mapRef?: React.RefObject<import('three').Points | null>;
}) {
  const { positions, intensities } = useMemo(() => ioSources(), []);
  const material = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({ chosen: { value: -1 }, markerSize: { value: mapRef ? 28 : 38 } }),
    [mapRef],
  );
  useLayoutEffect(() => {
    material.current!.uniforms.chosen.value = selected ?? -1;
  }, [selected]);
  return (
    <points
      ref={mapRef}
      userData={{ ioHeat: true }}
      scale={radius}
      raycast={() => null}
      renderOrder={2}
      name="JIRAM 4.8 μm"
    >
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-power" args={[intensities, 1]} />
      </bufferGeometry>
      <shaderMaterial
        uniforms={uniforms}
        ref={material}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
        vertexShader={`
      uniform float markerSize;
      uniform int chosen;
      varying float ring;
      attribute float power;
      varying float weight;
      varying float fade;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        // Bias the sprite along the eye ray so the terrain does not slice
        // through the halo. Its screen center stays on the measured site.
        float radius=length(modelViewMatrix[1].xyz);
        ring=gl_VertexID==chosen ? 1. : 0.;
        vec3 anchor=eye.xyz;
        // The comparison uses a parallel camera. Stay on the same
        // projected pixel and test the limb against parallel sightlines.
        bool parallel=projectionMatrix[2][3]==0.;
        vec3 sight=parallel ? vec3(0.,0.,1.) : normalize(-anchor);
        eye.xyz+=sight*min(mix(.075,.22,ring)*radius,.1*length(eye.xyz));
        gl_Position=projectionMatrix*eye;
        float facing=dot(normalize(normalMatrix*position),sight);
        float apparent=parallel ? .32 : projectionMatrix[1][1]*length(modelViewMatrix[1].xyz)/max(.0001,-anchor.z);
        weight=clamp(power,0.,1.);
        fade=smoothstep(.01,.26,facing)*smoothstep(.03,.18,apparent);
        gl_PointSize=clamp(apparent*46.,8.,52.)*(.52+1.15*weight);
        if(ring>.5)gl_PointSize=markerSize;
      }`}
        fragmentShader={`
      varying float ring;
      varying float weight;
      varying float fade;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float d=dot(p,p);
        float core=exp(-90.*d);
        float halo=exp(-6.*d);
        vec3 tint=mix(vec3(1.,.056,.002),vec3(1.,.68,.21),core);
        gl_FragColor=vec4(tint,fade*(.29+.84*weight)*(core+.35*halo));
        if(ring>.5 && d>.55){
          float line=1.-smoothstep(.026,.17,abs(d-.78));
          gl_FragColor=vec4(1.,.85,.45,line*smoothstep(0.,.25,fade));
        }
        #include <colorspace_fragment>
      }`}
      />
    </points>
  );
}
