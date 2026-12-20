import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, SRGBColorSpace, type Mesh } from 'three';
import { pebbleShape, widths } from './pebbleShape';

const vertex = `
varying vec3 p,n;
void main(){
 p=position;
 n=normalize(mat3(modelMatrix)*normal);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragment = `
varying vec3 p,n;
float hash(vec3 q){
 q=fract(q*.1031);
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise(vec3 q){
 vec3 a=floor(q),f=fract(q);f=f*f*(3.-2.*f);
 vec3 e=vec3(1.,0.,0.);
 return mix(mix(mix(hash(a),hash(a+e.xyy),f.x),mix(hash(a+e.yxy),hash(a+e.xxy),f.x),f.y),
 mix(mix(hash(a+e.yyx),hash(a+e.xyx),f.x),mix(hash(a+e.yxx),hash(a+1.),f.x),f.y),f.z);
}
void main(){
 vec3 q=p*68.;
 float m=noise(q)+.56*noise(q*2.35)+.25*noise(q*5.);
 float seam=abs(noise(q*.56+.57*m)-.52);
 float resolved=1.-smoothstep(.04,.29,length(fwidth(q)));
 float pits=noise(q*12.);
 float grain=resolved*(pits-.5);
 float h=m*.0005+grain*.00018;
 // Recover slope from object-locked relief and the local pixel footprint.
 vec3 bump=vec3(dFdx(h),dFdy(h),0.)*mat3(viewMatrix);
 vec3 N=normalize(n+clamp(bump/max(length(fwidth(p)),.00001),-.22,.22));
 float diffuse=dot(N,normalize(vec3(-.64,.78,.35)));
 vec3 tint=mix(vec3(.18,.078,.031),vec3(.88,.52,.23),smoothstep(.14,1.48,m));
 tint*=1.-.33*(1.-smoothstep(.0,.045,seam));
 vec3 c=tint*(.26+.64*max(0.,diffuse)+.18*N.y+.18*grain);
 c+=vec3(.37,.19,.065)*pow(clamp(1.-(mat3(viewMatrix)*N).z,0.,1.),3.)*max(0.,N.y);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;

function rulerTexture() {
  const c = document.createElement('canvas');
  c.width = 1300;
  c.height = 310;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffd79d';
  ctx.textAlign = 'center';
  ctx.font = '500 75px system-ui';
  for (const [index, width] of widths.entries()) {
    const cx = index ? 1110 : 500;
    const cm = Math.round(width * 100);
    const left = cx - cm * 25;
    ctx.fillRect(left, 0, cm * 50, 6);
    for (let i = 0; i <= cm; i++) ctx.fillRect(left + 50 * i - 3, 0, 6, i % 5 === 0 || i === cm ? 50 : 25);
    ctx.fillText(cm + ' cm', cx, 139);
  }
  ctx.fillStyle = '#e6d8c6';
  ctx.font = '62px system-ui';
  ctx.fillText('Illustrated shapes', 650, 254);
  const texture = new CanvasTexture(c);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function Pebble({ index, screen }: { index: 0 | 1; screen: boolean }) {
  const geometry = useMemo(() => pebbleShape(index), [index]);
  const stone = useRef<Mesh>(null);
  const hand = useRef<{ id: number; x: number; y: number } | undefined>(undefined);
  const invalidate = useThree((state) => state.invalidate);
  const canvas = useThree((state) => state.gl.domElement);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => {
    if (!screen) return;
    const panel = canvas.closest<HTMLElement>('.dragonfly-map__models');
    function key(event: KeyboardEvent) {
      const rock = stone.current;
      if (!rock || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'Home') rock.rotation.set(0, 0, 0);
      else if (Number(event.shiftKey) !== index) return;
      else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft')
        rock.rotation.y += event.key === 'ArrowRight' ? 0.24 : -0.24;
      else if (event.key === 'ArrowUp' || event.key === 'ArrowDown')
        rock.rotation.x += event.key === 'ArrowUp' ? -0.24 : 0.24;
      else return;
      event.preventDefault();
      invalidate();
    }
    panel?.addEventListener('keydown', key);
    return () => panel?.removeEventListener('keydown', key);
  }, [screen, canvas, index, invalidate]);
  const size = index ? 0.073 : 0.17;
  return (
    <group position={[index ? 0.092 : -0.03, index ? -0.016 : 0.01, 0]}>
      <mesh
        ref={stone}
        name={'Huygens model ' + Math.round(widths[index] * 100) + ' cm'}
        geometry={geometry}
        raycast={() => {}}
      >
        <shaderMaterial vertexShader={vertex} fragmentShader={fragment} toneMapped={false} />
      </mesh>
      <mesh
        name={'Turn pebble ' + index}
        position-z={widths[index] * 0.53}
        onPointerDown={(event) => {
          if (!event.uv) return;
          event.stopPropagation();
          hand.current = { id: event.pointerId, x: event.uv.x, y: event.uv.y };
        }}
        onPointerMove={(event) => {
          const grip = hand.current;
          if (!grip || !event.uv || grip.id !== event.pointerId || !stone.current) return;
          const { x, y } = event.uv;
          stone.current.rotation.y += (x - grip.x) * 4;
          stone.current.rotation.x -= (y - grip.y) * 4;
          grip.x = x;
          grip.y = y;
          invalidate();
        }}
        onPointerOut={() => {
          hand.current = undefined;
        }}
        onPointerCancel={() => {
          hand.current = undefined;
        }}
        onPointerUp={() => {
          hand.current = undefined;
        }}
      >
        <planeGeometry args={[size, size * 0.85]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  );
}

export function Pebbles({ screen = false }: { screen?: boolean }) {
  const ruler = useMemo(() => rulerTexture(), []);
  useEffect(() => () => ruler.dispose(), [ruler]);
  const viewport = useThree((state) => state.viewport);
  const scale = screen ? Math.min(viewport.width / 0.28, viewport.height / 0.273) : 1;
  return (
    <group name="Huygens size comparison" scale={scale}>
      <Pebble index={0} screen={screen} />
      <Pebble index={1} screen={screen} />
      <mesh position={[0, -0.101, 0]} raycast={() => {}}>
        <planeGeometry args={[0.26, 0.062]} />
        <meshBasicMaterial transparent map={ruler} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function PebblePanel() {
  return (
    <div
      className="dragonfly-map__models"
      tabIndex={0}
      role="group"
      aria-label="Illustrated shapes, approximately 15 and 4 centimeters wide. Drag to turn, or use arrows for the larger stone and Shift with arrows for the smaller one. Home resets both."
    >
      <Canvas
        orthographic
        camera={{ position: [0, 0, 1000], near: 1, far: 2500 }}
        frameloop="demand"
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true }}
      >
        <Pebbles screen />
      </Canvas>
    </div>
  );
}
