import { doubleEclipse, shadowCursor } from '../astronomy/doubleEclipse';
import { JupiterLightGuide } from '../components/scene/JupiterLightGuide';
import { jovianLight, shadowPassages } from '../astronomy/jovianLight';
import { getPlanetById } from '../data/planets';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  BackSide,
  type ShaderMaterial,
  CanvasTexture,
  Group,
  Mesh,
  SRGBColorSpace,
  LinearFilter,
  Vector3,
} from 'three';
import { Line } from '@react-three/drei';
import { usePlanetTexture } from '../utils/textures';
import { getMoonById } from '../data/moons';
import { approachSamples, pairNames, pairs, type Comparison, type Pair } from '../astronomy/jovianMeetings';
import { formatDate, formatTime } from '../components/ui/clockFormat';
import { JovianApproach, positions, trio, type Orbiter } from './jovianApproach';

const gold = '#ffcb7c',
  blue = '#90edff';
function Body({ id, radius, model }: { id: Orbiter | 'jupiter'; radius: number; model: JovianApproach }) {
  const map = usePlanetTexture(id, { maxWidth: id === 'jupiter' ? 2048 : 1024 });
  const uniforms = useMemo(
    () => ({
      photo: { value: map },
      ready: { value: !!map },
      gas: { value: id === 'jupiter' },
      sunlight: { value: new Vector3(1, 0, 0) },
      edge: { value: new Vector3() },
      offset: { value: 2 },
      blur: { value: 0 },
      phase: { value: 0 },
    }),
    [map, id],
  );
  const material = useRef<ShaderMaterial>(null);
  const spinHours = getPlanetById('jupiter')!.rotationPeriod;
  useFrame(() => {
    if (!model.comparison || !material.current) return;
    const uniforms = material.current.uniforms;
    const light = jovianLight(model.time);
    uniforms.sunlight.value.copy(light.direction);
    if (id === 'jupiter') {
      uniforms.phase.value = (model.time / (spinHours * 3600000)) % 1;
    } else {
      const i = trio.indexOf(id),
        p = light.centers[i],
        shadow = light.shadows[i];
      uniforms.phase.value = Math.atan2(-p.z, p.x) / (2 * Math.PI);
      uniforms.edge.value.copy(shadow.edge);
      uniforms.offset.value = shadow.offset;
      uniforms.blur.value = shadow.blur;
    }
  });
  return (
    <mesh name={'Dated ' + id} scale-y={id === 'jupiter' ? 0.935 : 1}>
      <sphereGeometry args={[radius, 64, 40]} />
      <shaderMaterial
        ref={material}
        key={map?.uuid ?? 'waiting'}
        uniforms={uniforms}
        vertexShader={`
        varying vec3 n,eye;
        varying vec2 st;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          n=normal;
          eye=vec3(dot(modelViewMatrix[0].xyz,-p.xyz),dot(modelViewMatrix[1].xyz,-p.xyz),dot(modelViewMatrix[2].xyz,-p.xyz));
          st=uv;
          gl_Position=projectionMatrix*p;
        }`}
        fragmentShader={`
        uniform sampler2D photo;
        uniform bool gas,ready;
        uniform vec3 sunlight,edge;
        uniform float offset,blur,phase;
        varying vec3 n,eye;
        varying vec2 st;
        void main(){
          vec3 normal=normalize(n);
          float incidence=dot(normal,sunlight);
          float shadow=gas?1.:smoothstep(-blur-.001,blur+.001,offset+dot(normal,edge));
          float rim=1.-max(0.,dot(normal,normalize(eye)));
          vec3 rock=ready?texture2D(photo,vec2(fract(st.x-phase),st.y)).rgb:vec3(.55,.41,.3);
          vec3 color=rock*(.04+shadow*(.09+1.52*pow(max(0.,incidence),.56)));
          if(gas)color+=vec3(.85,.69,.55)*pow(rim,3.)*(.09+.65*smoothstep(-.25,.25,incidence));
          gl_FragColor=vec4(color,1.);
          #include <colorspace_fragment>
        }`}
      />
    </mesh>
  );
}

function Tracks({ comparison, pair }: { comparison: Comparison; pair: Pair }) {
  // One true orbital period around the crossing, with no radial compression.
  const paths = useMemo(
    () =>
      trio.map((id, index) => {
        const period = getMoonById(id)!.orbitalPeriod * 86400000;
        return Array.from(
          { length: 129 },
          (_, i) => positions(comparison.alignment + (i / 128 - 0.5) * period)[index],
        );
      }),
    [comparison],
  );
  return (
    <>
      {trio.map((id, i) => (
        <Line
          key={id}
          points={paths[i]}
          color={colorFor(pair, id)}
          transparent
          opacity={0.44}
          lineWidth={1.2}
          depthWrite={false}
        />
      ))}
    </>
  );
}

function colorFor(pair: Pair, id: Orbiter) {
  const [a, b] = pairs[pair];
  return id === a ? gold : id === b ? blue : '#d4acff';
}

const left = 36,
  width = 696;
function createPlot(model: JovianApproach, comparison: Comparison) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 186;
  const ctx = canvas.getContext('2d')!;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = LinearFilter;
  const bars = shadowPassages(comparison);
  const samples = approachSamples(model.pair, comparison);
  const peak = Math.max(...samples.map((s) => s.gradient));
  let elapsed = 0,
    last = -1;
  const paint = (dt: number) => {
    elapsed += dt;
    if (model.fraction === last || (!model.paused && last >= 0 && elapsed < 0.1)) return;
    elapsed = 0;
    last = model.fraction;

    const date = new Date(model.time);
    const reading = model.reading;
    ctx.clearRect(0, 0, 768, 186);
    ctx.fillStyle = 'rgba(4,10,22,.93)';
    ctx.beginPath();
    ctx.roundRect(0, 0, 768, 186, 28);
    ctx.fill();
    ctx.fillStyle = '#f1f6ff';
    ctx.font = '600 27px system-ui';
    ctx.fillText(pairNames[model.pair].replace(' and ', ' · '), left, 39);
    ctx.font = '24px system-ui';
    ctx.textAlign = 'right';
    ctx.fillText(formatDate(date) + '   ' + formatTime(date) + ' UTC', 732, 39);
    ctx.textAlign = 'left';
    if (model.double) {
      doubleEclipse().lanes.forEach(({ start, end, id }, i) => {
        const y = 83 + i * 58;
        ctx.fillStyle = '#2c4a76';
        ctx.beginPath();
        ctx.roundRect(
          left + shadowCursor(start) * width,
          y - 20,
          (shadowCursor(end) - shadowCursor(start)) * width,
          40,
          12,
        );
        ctx.fill();
        ctx.strokeStyle = colorFor(model.pair, id);
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(732, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = model.time >= start && model.time <= end ? '#09101c' : colorFor(model.pair, id);
        ctx.beginPath();
        ctx.arc(left + model.fraction * width, y, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      texture.needsUpdate = true;
      return;
    }
    const scale = width / (comparison.alignment - comparison.opposition);
    for (const bar of bars) {
      ctx.fillStyle = colorFor(model.pair, bar.id);
      const active = model.time >= bar.start && model.time <= bar.end;
      ctx.globalAlpha = active ? 1 : 0.62;
      ctx.fillRect(
        left + (bar.start - comparison.opposition) * scale,
        52 + trio.indexOf(bar.id) * 8,
        (bar.end - bar.start) * scale,
        active ? 8 : 5,
      );
      ctx.globalAlpha = 1;
    }
    const cx = left + model.fraction * width;
    ctx.strokeStyle = '#cdddf4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, 51);
    ctx.lineTo(cx, 134);
    ctx.stroke();
    for (const key of ['gradient', 'ratio'] as const) {
      const force = key === 'ratio';
      const y = (n: number) => 128 - (72 * n) / peak;
      ctx.strokeStyle = ctx.fillStyle = force ? gold : blue;
      ctx.setLineDash(force ? [10, 6] : []);
      ctx.lineWidth = 4;
      ctx.beginPath();
      samples.forEach((s, i) => ctx.lineTo(left + (i * width) / 100, y(s[key])));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(cx, y(reading[key]), 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '600 26px system-ui';
      ctx.textAlign = force ? 'left' : 'right';
      ctx.fillText(
        (force ? 'Pull  ' : 'Tidal gradient  ') + reading[key].toFixed(1) + '×',
        force ? left : 732,
        168,
      );
    }
    texture.needsUpdate = true;
  };
  return { texture, paint };
}
function Graph({
  model,
  comparison,
  seek,
}: {
  model: JovianApproach;
  comparison: Comparison;
  seek: (fraction: number) => void;
}) {
  const plot = useMemo(() => createPlot(model, comparison), [model, comparison]);
  useEffect(() => () => plot.texture.dispose(), [plot]);
  useFrame((_, dt) => {
    plot.paint(dt);
  });
  return (
    <mesh
      name="Moon approach graph"
      position={[0, 0.64, 0.34]}
      rotation-x={0.43}
      onPointerDown={(e) => {
        if (e.uv) {
          e.stopPropagation();
          seek((e.uv.x * 768 - left) / width);
        }
      }}
    >
      <planeGeometry args={[0.94, (0.94 * 186) / 768]} />
      <meshBasicMaterial map={plot.texture} toneMapped={false} transparent depthWrite={false} />
    </mesh>
  );
}

export function JovianTable({ model, seek }: { model: JovianApproach; seek: (fraction: number) => void }) {
  const plane = useRef<Group>(null);
  const moons = useRef<(Group | null)[]>([]);
  const rays = useRef<(Mesh | null)[]>([]);
  const last = useRef(-1);
  const comparison = model.comparison;
  useFrame((_, dt) => {
    const disk = plane.current!;
    disk.rotation.set(model.pitch, model.target, 0, 'XYZ');
    disk.scale.setScalar(0.57 * model.zoom);
    model.tick(dt);
    if (!comparison || model.time === last.current) return;
    last.current = model.time;
    const points = jovianLight(model.time).centers;
    for (let i = 0; i < 3; i++) {
      const p = points[i].clone().divideScalar(1070400),
        ray = rays.current[i]!;
      moons.current[i]!.position.copy(p);
      ray.position.copy(p).multiplyScalar(0.5);
      ray.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), p.clone().normalize());
      ray.scale.set(0.004, 0.004, p.length());
    }
  }, -1);
  return (
    <>
      <group ref={plane} name="Dated orbital plane" position-y={-0.025}>
        {comparison && <JupiterLightGuide clock={() => model.time} table />}
        <Body model={model} id="jupiter" radius={0.168} />
        {comparison && <Tracks comparison={comparison} pair={model.pair} />}
        {comparison &&
          trio.map((id, i) => (
            <group key={id}>
              <mesh
                ref={(el) => {
                  rays.current[i] = el;
                }}
                name={'Spoke ' + id}
              >
                <boxGeometry />
                <meshBasicMaterial
                  color={colorFor(model.pair, id)}
                  toneMapped={false}
                  transparent
                  opacity={0.75}
                  depthWrite={false}
                />
              </mesh>
              <group
                ref={(el) => {
                  moons.current[i] = el;
                }}
                name={'Dated position ' + id}
              >
                <Body model={model} id={id} radius={i === 2 ? 0.05 : 0.038} />
                <mesh scale={i === 2 ? 0.056 : 0.044}>
                  <sphereGeometry args={[1, 32, 24]} />
                  <meshBasicMaterial side={BackSide} color={colorFor(model.pair, id)} toneMapped={false} />
                </mesh>
              </group>
            </group>
          ))}
      </group>
      {comparison && model.graph && <Graph model={model} comparison={comparison} seek={seek} />}
    </>
  );
}
