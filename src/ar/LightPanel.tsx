import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, Mesh, type ShaderMaterial, SRGBColorSpace, Vector3 } from 'three';
import { front, height, lightMap, rail, width, targets, targetWidth } from '../journey/lightMap';
import type { Sunlight } from '../journey/sunlight';

export function LightPanel({
  flash,
  place,
  select,
}: {
  flash: Sunlight;
  select: (world: string) => void;
  place: (mesh: Mesh) => void;
}) {
  const ref = useRef<Mesh>(null);
  const hover = useRef(-1);
  const eye = useMemo(() => new Vector3(), []);
  const uniforms = useMemo(() => {
    const map = new CanvasTexture(lightMap(flash.scene));
    map.colorSpace = SRGBColorSpace;
    return { atlas: { value: map }, cursor: { value: 0 }, target: { value: -1 } };
  }, [flash.scene]);
  useEffect(() => () => uniforms.atlas.value.dispose(), [uniforms]);
  useFrame(({ camera, gl }) => {
    const panel = ref.current!;
    place(panel);
    panel.lookAt(camera.getWorldPosition(eye));
    const fraction = flash.advance(
      performance.now(),
      !panel.visible || gl.xr.getSession()?.visibilityState !== 'visible',
    );
    const values = (panel.material as ShaderMaterial).uniforms;
    values.target.value = hover.current;
    values.cursor.value = fraction === 1 ? width + 40 : front(fraction);
  });
  return (
    <mesh
      ref={ref}
      name="Sunlight travel"
      onPointerMove={(e) => {
        e.stopPropagation();
        const x = e.uv?.x ?? -1;
        hover.current = targets.find((t) => Math.abs(t.center - x) <= targetWidth / 2)?.center ?? -1;
      }}
      onPointerOut={() => {
        hover.current = -1;
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (!e.uv) return;
        const x = e.uv.x;
        const hit = targets.find((t) => Math.abs(t.center - x) <= targetWidth / 2);
        if (hit) select(hit.id);
      }}
      renderOrder={100}
    >
      <planeGeometry args={[0.82, (0.82 * height) / width]} />
      <shaderMaterial
        transparent
        depthWrite={false}
        depthTest={false}
        toneMapped={false}
        uniforms={uniforms}
        vertexShader={`
 varying vec2 st;
 void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `}
        fragmentShader={`
 uniform sampler2D atlas;
 uniform float cursor, target;
 varying vec2 st;
 void main(){
   vec2 d=st*vec2(${width}.,${height}.)-vec2(cursor,${height - rail}.);
   vec4 dim=texture2D(atlas,vec2(st.x,.5+.5*st.y));
   vec4 bright=texture2D(atlas,vec2(st.x,.5*st.y));
   gl_FragColor=mix(bright,dim,smoothstep(-1.,1.,d.x));
   gl_FragColor.rgb+=vec3(1.,.73,.26)*exp(-dot(d,d)/200.);
   gl_FragColor.rgb+=vec3(.22,.16,.07)*(1.-smoothstep(.038,.055,abs(st.x-target)));
   #include <colorspace_fragment>
 }`}
      />
    </mesh>
  );
}
