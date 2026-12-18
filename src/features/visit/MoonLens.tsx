import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Light, Mesh, type Object3D, PerspectiveCamera, Uniform, Vector2 } from 'three';
import { Effect } from 'postprocessing';

const shader = `
uniform vec2 lens;
void mainUv(inout vec2 uv){
  vec2 p=uv*2.-1.;
  vec2 q=p*vec2(aspect,1.);
  float r2=lens.x*dot(q,q);
  float cap=clamp(.66-.30*aspect,.36,.52);
  float k=r2/pow(1.+pow(r2/cap,6.),1./6.);
  uv=.5+.5*p*lens.y/(1.-k);
}`;
export function MoonLens() {
  const effect = useMemo(
    () => new Effect('MoonLens', shader, { uniforms: new Map([['lens', new Uniform(new Vector2(0, 1))]]) }),
    [],
  );
  // The composer runs at priority 1. Reserve a layer for the nearby moon
  // during that pass, then draw its sphere and streamed tiles once, directly
  // into the canvas. The sky and ground share a pose and central image scale.
  const ground = useMemo(() => new PerspectiveCamera(), []);
  const masks = useMemo(() => new Map<Object3D, number>(), []);
  useFrame(({ camera, scene, gl }) => {
    const lens = effect.uniforms.get('lens')!.value as Vector2;
    if (camera.userData.moonLens) lens.copy(camera.userData.moonLens);
    else lens.set(0, 1);
    const id = camera.userData.groundId;
    if (!id || gl.xr.isPresenting || !(camera instanceof PerspectiveCamera)) return;
    ground.copy(camera);
    ground.layers.set(10);
    ground.zoom /= lens.y;
    // The low floor hover needs a shorter near plane only on the terrain pass.
    ground.near = camera.userData.floorView ? 0.0000003 : 0.000004;
    ground.updateProjectionMatrix();
    scene.traverseVisible((object) => {
      if (object instanceof Light) {
        masks.set(object, object.layers.mask);
        object.layers.enable(10);
      } else if (
        object instanceof Mesh &&
        (object.userData.destination?.id === id || object.userData.dawnDisc)
      ) {
        masks.set(object, object.layers.mask);
        object.layers.set(10);
      }
    });
  });
  useFrame(({ scene, gl }) => {
    if (!masks.size) return;
    const background = scene.background;
    const clear = gl.autoClear;
    try {
      scene.background = null;
      gl.autoClear = false;
      gl.clearDepth();
      gl.render(scene, ground);
    } finally {
      gl.autoClear = clear;
      scene.background = background;
      masks.forEach((mask, object) => {
        object.layers.mask = mask;
      });
      masks.clear();
    }
  }, 2);
  return <primitive object={effect} />;
}
