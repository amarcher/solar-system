import { createPortal, useFrame } from '@react-three/fiber';
import { useState, useEffect, useMemo } from 'react';
import { WebGLRenderTarget, Scene, PerspectiveCamera } from 'three';
// An optical view in the room or a magnifier in space. Both eyes see
// the same physical display, while the landscape keeps normal head tracking.
export function Scope({
  children,
  name,
  fov,
  pitch,
  linear = false,
}: {
  children: React.ReactNode;
  name: string;
  fov: number;
  pitch: number;
  linear?: boolean;
}) {
  const [scene] = useState(() => new Scene());
  const camera = useMemo(() => {
    const c = new PerspectiveCamera(fov, 1, 0.00015, 220);
    c.rotation.x = pitch;
    return c;
  }, [fov, pitch]);
  const target = useMemo(() => new WebGLRenderTarget(640, 640), []);
  useEffect(() => () => target.dispose(), [target]);
  useFrame(({ gl }) => {
    const prev = gl.getRenderTarget(),
      enabled = gl.xr.enabled;
    try {
      gl.xr.enabled = false;
      gl.setRenderTarget(target);
      gl.clear();
      gl.render(scene, camera);
    } finally {
      gl.setRenderTarget(prev);
      gl.xr.enabled = enabled;
    }
  });
  return (
    <>
      {createPortal(children, scene)}
      <group position={[0, 0, -1.45]} name={name}>
        <mesh>
          <circleGeometry args={[0.536, 96]} />
          <shaderMaterial
            uniforms={{ image: { value: target.texture } }}
            vertexShader={
              'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
            }
            fragmentShader={
              `uniform sampler2D image;varying vec2 v;void main(){
                gl_FragColor=texture2D(image,v);
                ${linear ? '#include <colorspace_fragment>' : ''}
              }`
            }
          />
        </mesh>
        <mesh>
          <ringGeometry args={[0.535, 0.55, 96]} />
          <meshBasicMaterial color="#252932" />
        </mesh>
        <mesh>
          <ringGeometry args={[0.55, 0.553, 96]} />
          <meshBasicMaterial color="#baa37b" />
        </mesh>
      </group>
    </>
  );
}
