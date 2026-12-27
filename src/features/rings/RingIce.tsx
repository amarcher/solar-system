import { useSaturnClouds } from './useSaturnClouds';
import { encounterIce, iceSeeds } from './encounterIce';
import { iceVolume } from '../pilot/headsetIce';
import { icePosition } from './contact';
import { polarRadius } from './rain';
import { ApproachSheet } from './ApproachSheet';
import { approachFrame } from './approach';
import {RingRainModel} from './RingRainModel';
import { IceMoon } from './IceMoon';
import { PanPhoto } from './PanPhoto';
import { DaphnisWaves } from './DaphnisWaves';
import { PanWake } from './PanWake';
import { useMemo, useRef, useEffect } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import {
  AdditiveBlending, BackSide, LinearMipmapLinearFilter, type Data3DTexture,
  Vector3, Vector4,
  type Mesh,
  ShaderMaterial,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  PerspectiveCamera,
  Scene,
} from 'three';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { RealisticStarField } from '../../components/scene/RealisticStarField';
import { ringFrames } from '../../data/ringBands';
import { usePlanetTexture, useRingTexture } from '../../utils/textures';
import { angularRadius, particles, shear, type RingVisit } from './edge';

const light = 'uniform vec3 sun; uniform float sunlight;';
function lighting(view:RingVisit){
  return {sun:{value:view.sun.direction},sunlight:{get value(){return view.sun.light;}}};
}
const vertex = `
  attribute vec4 field;
  varying vec3 pos, face, rounded, toEye;
  varying float salt;
  varying vec2 turn;
  uniform float elapsed, resolveIce;
  void main(){
    salt=fract(field.x*37.61+field.z*11.19);
    float a=salt*50.+elapsed*(salt-.5)*.11;
    turn=vec2(cos(a),sin(a));
    mat2 spin=mat2(turn.x,turn.y,-turn.y,turn.x);
    vec3 p=position;
    p*=vec3(1.,.64+.32*salt,.82+.14*cos(salt*44.));
    p*=1.+.12*sin(p.x*4.+salt*22.)*cos(p.z*6.)+.11*cos(4.*p.y+2.*p.z+salt*6.);
    // Flatten a few faces on larger shards in the surrounding field.
    #ifdef FACETS
      vec3 cut=normalize(vec3(.45,salt-.5,-.83));
      float slab=dot(p,cut);
      p-=cut*sign(slab)*max(0.,abs(slab)-.71)*.77;
      p.y=clamp(p.y,-.71,.78);
    #endif
    pos=p;
    p.xy=spin*p.xy;
    p.xz=spin*p.xz;
    rounded=normalize(p);
    vec3 center=field.xyz;
    float span=min(160.,-field.z*1.6+8.);
    // Wrap outside the local field. 20 seconds of shear per second.
    center.x=mod(center.x+span+${shear * 20}*center.z*elapsed,2.*span)-span;
    face=center+p*field.w*resolveIce*(1.-smoothstep(.86,1.,abs(center.x)/span));
    vec4 point=modelViewMatrix*vec4(face,1.);
    toEye=-point.xyz*mat3(modelViewMatrix);
    gl_Position=projectionMatrix*point;
  }`;
// Rotate about the impact axis. Both tips stay at x = ±radius, so
// the irregular surfaces just meet at the analytic contact instant.
const contactVertex = `
  uniform vec4 body;
  uniform float elapsed, seed;
  varying vec3 pos, face, rounded, toEye;
  varying float salt;
  varying vec2 turn;
  void main(){
    salt=seed;
    float a=elapsed*(seed-.72)*.94+seed*13.;
    turn=vec2(cos(a),sin(a));
    vec3 p=position;
    pos=p;
    mat2 spin=mat2(turn.x,turn.y,-turn.y,turn.x);
    p.yz=spin*p.yz;
    rounded=vec3(normal.x,spin*normal.yz);
    face=body.xyz+p*body.w*(1.-smoothstep(75.,90.,elapsed));
    vec4 point=modelViewMatrix*vec4(face,1.);
    toEye=-point.xyz*mat3(modelViewMatrix);
    gl_Position=projectionMatrix*point;
  }`;
const elasticFragment = `
  uniform float elapsed;
  varying vec3 rounded, toEye;
  void main(){
    float rim=1.-abs(dot(normalize(rounded),normalize(toEye)));
    float fade=smoothstep(.02,.32,elapsed)*(1.-smoothstep(6.,10.,elapsed));
    gl_FragColor=vec4(.10,.68,1.,fade*(.12+.85*smoothstep(.28,.86,rim)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const fragment = `
  #ifdef CONTACT
    uniform vec4 neighbor;
    uniform float elapsed, seed;

    // A buried fracture has two lips. Its bright edge drifts relative
    // to the frost as the refracted sightline moves through the piece.
    float vein(vec3 q,vec3 plane,float offset,float width) {
      float d=dot(q,plane)+offset;
      float pixel=max(fwidth(d),.001);
      return smoothstep(-width-pixel,0.,d)*(1.-smoothstep(0.,pixel+.24*width,d))
        *width/(width+pixel);
    }
  #endif
  varying vec3 pos, face, rounded, toEye;
  varying float salt;
  varying vec2 turn;
  ${light}
  uniform highp sampler3D crystals;
  void main(){
    vec3 n=normalize(mix(normalize(cross(dFdx(face),dFdy(face))),rounded,.58));
    // A continuous volume follows each tumbling piece, including the
    // slopes. Mips average the fine crystals before they become subpixel.
    vec3 grain=pos+salt*15.;
    vec4 bed=texture(crystals,grain*(4./32.))-.5;
    vec4 chips=texture(crystals,grain*(14./32.)+bed.xyz*.025)-.5;
    vec4 grit=texture(crystals,grain*(43./32.))-.5;
    float frost=.5+.48*bed.w+.32*chips.w+.25*grit.w;
    vec3 slope=.5*bed.xyz+.64*chips.xyz+.78*grit.xyz;
    mat2 spin=mat2(turn.x,turn.y,-turn.y,turn.x);
    #ifdef CONTACT
      vec4 fine=texture(crystals,grain*(108./32.))-.5;
      slope=.53*slope+fine.xyz*.44;
      frost+=fine.w*.29;
      slope.yz=spin*slope.yz;
    #else
      slope.xy=spin*slope.xy;
      slope.xz=spin*slope.xz;
    #endif
    n=normalize(n+slope-n*dot(n,slope));
    float ref=dot(n,sun);
    float exposed=smoothstep(-3.2,3.2,face.y+salt*1.7);
    float diffuse=sunlight*max(0.,ref)*(.035+.965*exposed*exposed);
    #ifdef CONTACT
      vec3 delta=neighbor.xyz-face;
      float along=dot(delta,sun);
      float offAxis=length(delta-along*sun)/neighbor.w;
      float visibility=mix(1.,smoothstep(.65,1.08,offAxis),smoothstep(0.,.2,along));
      diffuse*=visibility;
    #endif
    // Work in the same local frame as the particles, including descent.
    vec3 eye=normalize(toEye);
    float glaze=pow(max(0.,dot(n,normalize(sun+eye))),24.);
    vec3 color=mix(vec3(.23,.22,.21),vec3(.85,.96,1.12),smoothstep(.14,.79,frost));
    vec3 ambient=vec3(.052,.076,.119)*(.54+.46*n.y)+vec3(.085,.058,.036)*max(0.,-n.z);
    #ifdef CONTACT
      ambient*=1.-.72*(1.-smoothstep(.81,1.68,length(delta)/neighbor.w));
    #endif
    // Faint fill from the lit ring beyond the shadow and Saturn's limb.
    // The contrast is lifted for headset displays in the dark.
    float bounce=pow(max(0.,dot(n,normalize(vec3(.36,.75,-.72)))),2.);
    ambient=mix(vec3(.013,.023,.047)+vec3(.13,.19,.26)*bounce,ambient,sunlight);
    vec3 tint=color*(ambient+vec3(1.72,1.53,1.29)*diffuse+.58*glaze*diffuse)*(.38+salt*.77);
    float glint=pow(1.-clamp(dot(n,eye),0.,1.),3.)*max(0.,ref+.2);
    tint+=vec3(.30,.46,.57)*glint*exposed*sunlight;
    // A soft forward lobe lights the fractured edges before occultation.
    float backlight=pow(max(0.,dot(sun,-eye)),8.);
    float fringe=pow(1.-clamp(dot(n,eye),0.,1.),2.4);
    tint+=vec3(1.,.77,.46)*fringe*backlight*exposed*sunlight*(.18+.55*frost);
    tint+=(1.-sunlight)*fringe*(.21+.65*frost)*(.2+.8*bounce)*vec3(.29,.35,.44);
    // Shorter paths through thin, rough ice let light into the dark edge.
    float scatter=pow(1.-clamp(dot(normalize(rounded),eye),0.,1.),1.7);
    float thin=smoothstep(.2,.84,frost)*(.5+.5*salt);
    tint+=vec3(.16,.32,.41)*scatter*thin*sunlight*exposed
      *smoothstep(-.65,.48,dot(normalize(rounded),sun))*(1.-max(ref,0.));
    #ifdef FACETS
      float glass=1.-smoothstep(.23,.56,frost);
      float spill=sunlight*smoothstep(-.45,.65,dot(normalize(rounded),sun));
      tint+=vec3(.071,.17,.24)*glass*(.14+spill)*(.42+.58*exposed);
    #endif
    #ifdef CONTACT
      // Return to the body's own coordinates before tracing a short
      // path into the ice. Smooth normals keep the inclusions coherent
      // across triangles. The exit path is estimated, not ray traced.
      vec3 localN=normalize(rounded);
      vec3 incident=refract(-eye,localN,.76);
      incident.yz=incident.yz*spin;
      vec3 under=pos+.19*incident;
      vec4 strata=texture(crystals,(under+salt*18.)*(2.8/32.))-.5;
      vec3 q=under+.068*strata.xyz+.021*bed.xyz;
      q.xz=mat2(cos(seed*4.),sin(seed*4.),-sin(seed*4.),cos(seed*4.))*q.xz;
      vec3 plane=normalize(vec3(.84,seed-.19,-.53));
      float split=vein(q,plane,.45,.025)+vein(q,plane,.545,.008)
        +vein(q,vec3(-.36,.91,.21),.21,.015)
        +vein(q,vec3(.17,.54,.82),-.52,.01);
      split*=smoothstep(-.42,.31,strata.w+.22*chips.w);
      float clearIce=1.-smoothstep(.29,.61,frost+.29*strata.w);
      float edge=1.-clamp(dot(eye,localN),0.,1.);
      float path=max(.0,dot(localN,sun));
      float scatterLight=sunlight*visibility*(.16+.84*smoothstep(-.65,.5,dot(localN,sun)));
      float through=clearIce*(.17+.83*edge);
      vec3 core=vec3(.053,.115,.155)*(.36+.62*strata.y);
      tint=mix(tint,tint*.48+core*(.29+scatterLight*2.),clearIce);
      tint+=(vec3(.22,.39,.51)*through+vec3(.53,.77,.84)*split*(.12+.88*clearIce))
        *(.07+scatterLight);
      float polish=pow(max(0.,dot(normalize(localN+.26*slope),normalize(eye+sun))),58.);
      tint+=sunlight*visibility*vec3(.81,.88,.98)*(.4*glaze+1.4*polish)
        *(.2+clearIce)*smoothstep(0.,.28,path);
    #endif
    float horizon=smoothstep(20.,140.,length(face));
    gl_FragColor=vec4(mix(tint,mix(vec3(.027,.043,.087),vec3(.26,.214,.17),sunlight),.51*horizon),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// A single world-space gauge in the plane of the encounter, shared by both
// eyes. Endpoints come from the same ideal contact spheres as the collision.
const gaugeFragment = `
  varying vec2 point;
  uniform vec4 spans;
  uniform float opacity;
  float ruler(vec2 ends, float y, float pixel) {
    vec2 d = vec2(abs(point.x - .5*(ends.x+ends.y)) - .5*(ends.y-ends.x), point.y-y);
    float stroke = length(vec2(max(d.x,0.),d.y)) - max(.006,pixel*.75);
    float tip = length(d) - max(.023,pixel*1.55);
    return 1.-smoothstep(-pixel,pixel,min(stroke,tip));
  }
  void main(){
    float pixel = min(.032,max(.001,fwidth(point.y)));
    float gold = ruler(spans.xy,.067,pixel);
    float blue = ruler(spans.zw,-.067,pixel)*step(.001,spans.w-spans.z);
    gl_FragColor = vec4(mix(vec3(1.,.53,.085), vec3(.09,.72,1.), blue),max(gold,blue)*opacity);
    #include <colorspace_fragment>
  }`;

function Encounter({ view, crystals }: { view: RingVisit; crystals: Data3DTexture }) {
  const group = useRef<Group>(null);
  const pieces = useMemo(() => iceSeeds.map(encounterIce), []);
  useEffect(() => () => pieces.forEach(piece => piece.dispose()), [pieces]);
  const pair = useMemo(() => {
    const bodies = [new Vector4(), new Vector4()];
    return bodies.map((body, i) => ({
      ...lighting(view), crystals: { value: crystals }, body: { value: body }, neighbor: { value: bodies[1-i] },
      seed: { value: iceSeeds[i] }, elapsed: { get value() { return view.contactTime ?? 0; } },
    }));
  }, [view, crystals]);
  const comparison = useRef<Group>(null);
  const gauge = useRef<Mesh>(null);
  const measure = useMemo(() => ({spans:{value:new Vector4()}, opacity:{value:1}}), []);
  const elastic = useMemo(() => pair.map(({ seed, elapsed }) => ({
    seed, elapsed, body: { value: new Vector4() },
  })), [pair]);
  useFrame(() => {
    if (!group.current || !comparison.current || !gauge.current) return;
    const t = view.contactTime;
    comparison.current.visible = view.comparingBounce && t !== undefined && t > 0 && t < 10;
    if (comparison.current.visible && t !== undefined) {
      icePosition(0, t, elastic[0].body.value, 1);
      icePosition(1, t, elastic[1].body.value, 1);
    }
    group.current.visible = t !== undefined && t < 90 && view.approach === 1;
    if (t === undefined) return;
    icePosition(0, t, pair[0].body.value);
    icePosition(1, t, pair[1].body.value);
    gauge.current.visible = view.comparingBounce && Math.abs(t) < 3.5;
    if (gauge.current.visible) {
      const a = pair[0].body.value, b = pair[1].body.value;
      const c = elastic[0].body.value, d = elastic[1].body.value;
      measure.spans.value.set(a.x+a.w, b.x-b.w, t>0 ? c.x+c.w : 0, t>0 ? d.x-d.w : 0);
      measure.opacity.value = Math.min(1, 3.5 - Math.abs(t));
    }
  });
  return (
    <group ref={group} name="Ring encounter">
      <mesh ref={gauge} name="Rebound distances" position={[0,-1.18,-3.55]} raycast={() => {}}>
        <planeGeometry args={[6,.32]} />
        <shaderMaterial uniforms={measure} transparent depthWrite={false}
          vertexShader={`varying vec2 point;
            void main(){point=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
          fragmentShader={gaugeFragment} />
      </mesh>
      <group ref={comparison} name="Elastic rebound">
        {elastic.map((uniforms, i) => (
          <mesh key={i} geometry={pieces[i]} name={'Elastic ice ' + i} frustumCulled={false} raycast={() => {}}>
            <shaderMaterial transparent depthWrite={false} uniforms={uniforms}
              vertexShader={contactVertex} fragmentShader={elasticFragment} />
          </mesh>
        ))}
      </group>
      {pair.map((uniforms, i) => (
        <mesh key={i} geometry={pieces[i]} name={'Colliding ice ' + i} frustumCulled={false}>
          <shaderMaterial uniforms={uniforms} vertexShader={contactVertex}
            fragmentShader={fragment} defines={{ CONTACT: 1 }} />
        </mesh>
      ))}
    </group>
  );
}

function Ice({
  crystals,
  near,
  far,
  size,
  count,
  detail,
  view,
}: {
  crystals: Data3DTexture;
  near: number;
  far: number;
  size: number;
  count: number;
  detail: number;
  view: RingVisit;
}) {
  const geometry = useMemo(() => {
    const stone = new IcosahedronGeometry(1, detail);
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', stone.getAttribute('position'));
    g.setAttribute('field', new InstancedBufferAttribute(particles(count, 42 + count, near, far, size), 4));
    g.instanceCount = count;
    return g;
  }, [near, far, size, count, detail]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const uniforms = useMemo(() => ({ ...lighting(view), crystals: { value: crystals }, elapsed: { value: 0 }, resolveIce: { value: 1 } }), [view, crystals]);
  const material = useRef<ShaderMaterial>(null);
  useFrame(() => {
    if (!material.current) return;
    material.current.uniforms.elapsed.value = view.seconds;
    material.current.uniforms.resolveIce.value = view.approach === 1 ? 1 : approachFrame(view.approach).local;
  });
  return (
    <mesh geometry={geometry} frustumCulled={false} name="A ring ice">
      <shaderMaterial ref={material} vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms}
        defines={size > 1 && detail > 0 ? { FACETS: 1 } : undefined} />
    </mesh>
  );
}

export function RingIce({ view, tap }: { view: RingVisit; tap?: (wide?: boolean) => void }) {
  const crystals = useMemo(() => {
    const volume = iceVolume();
    volume.generateMipmaps = true;
    volume.minFilter = LinearMipmapLinearFilter;
    return volume;
  }, []);
  useEffect(() => () => crystals.dispose(), [crystals]);
  const texture = usePlanetTexture('saturn');
  const rings = useRingTexture('saturn');
  const reduced = useReducedMotion();
  const field = useRef<Group>(null);
  const globe = useRef<Mesh>(null);
  const near = useRef<Group>(null);
  const clouds = useSaturnClouds(texture);
  const uniforms = useMemo(
    () => ({ ...lighting(view), ...clouds, ringMap: { value: rings } }),
    [clouds, rings, view],
  );
  useFrame((_, dt) => {
    // The globe itself can be behind a turned headset. Arrival must not
    // depend on looking straight ahead during the crossing.
    if (view.diagram || (texture && rings && (view.opening < 1 || view.approach < 1))) view.rendered();
    view.advance(dt, reduced);
    if (field.current) field.current.position.y = -view.height;
    if (globe.current && near.current) {
      const frame = approachFrame(view.approach);
      globe.current.position.y = frame.globeY;
      globe.current.scale.set(1, polarRadius, 1).multiplyScalar(frame.globeScale);
      near.current.visible = frame.local > 0;
      near.current.position.y = -6 * (1 - frame.local) ** 2;
    }
  }, -1);
  const horizon = useMemo(
    () => ({
      ...lighting(view),
      altitude: { get value() { return view.height; } },
      elapsed: { get value() { return view.seconds; } },
      resolved: { get value() { return approachFrame(view.approach).local; } },
    }),
    [view],
  );
  if(view.rain)return <RingRainModel model={view.rain} tabletop={view.tabletop} tap={tap} bands={texture} rings={rings}/>;
  if (view.study) return <IceMoon study={view.study} tabletop={view.tabletop} bands={texture} tap={tap} />;
  if (view.pan)
    return (
      <group key="pan" pointerEvents="auto" name="Encke Gap">
        <group visible={!view.waves && !view.showingPhoto}>
          <PanWake view={view} tap={tap} />
        </group>
        {view.plate && <group visible={!view.waves}><PanPhoto view={view} plate={view.plate} tap={tap}/></group>}
        {view.waves && <DaphnisWaves view={view} waves={view.waves} tap={tap}/>}
      </group>
    );
  return (
    <group pointerEvents="none" name="Encke Gap">
      {/* Compress only the distant globe, keeping its angular diameter. */}
      <mesh
        onAfterRender={() => {
          if (texture && rings) view.rendered();
        }}
        // The combined XR frustum can reject this compressed sphere before
        // either eye draws it under the scaled room origin. Clip per eye.
        frustumCulled={false}
        ref={globe}
        name="Saturn from Encke"
        position={[0, 0, -280]}
        scale-y={polarRadius}
      >
        <sphereGeometry args={[280 * Math.sin(angularRadius), 128, 80]} />
        <shaderMaterial
          uniforms={uniforms}
          vertexShader={`
        varying vec3 n, eye;
        varying vec2 st;
        void main(){
          n=normal;
          st=uv;
          vec4 point=modelViewMatrix*vec4(position,1.);
          eye=(-point.xyz*mat3(modelViewMatrix))/vec3(1.,${polarRadius},1.);
          gl_Position=projectionMatrix*point;
        }
      `}
          fragmentShader={`
        varying vec3 n, eye;
        varying vec2 st;
        uniform sampler2D bands, ringMap;
        uniform bool loaded;
        ${light}
        void main(){
          vec3 N=normalize(n/vec3(1.,${polarRadius},1.));
          float day=dot(N,sun);
          vec3 p=normalize(n)*vec3(1.,${polarRadius},1.);
          float radial=length(p.xz-sun.xz*p.y/sun.y);
          float lookup=(radial*${ringFrames.saturn.radius}.0-${ringFrames.saturn.inner}.0)/${ringFrames.saturn.outer - ringFrames.saturn.inner};
          float shade=texture2D(ringMap,vec2(lookup,.5),.3).a;
          float transmission=1.-.88*shade*step(0.,lookup)*step(lookup,1.)*step(p.y,0.);
          float rim=pow(1.-clamp(dot(N,normalize(eye)),0.,1.),3.);
          vec3 cloud=texture2D(bands,st).rgb;
          // Recover fine belts in the blurred diffuse map as Saturn
          // fills the view. Keep contrast tied to the mapped latitudes.
          vec2 offset=vec2(0.,.012);
          vec3 broad=.5*(texture2D(bands,st+offset).rgb+texture2D(bands,st-offset).rgb);
          cloud=max(vec3(0.),cloud+.88*(cloud-broad)*smoothstep(.1,.48,cloud.g));
          vec3 base=pow(cloud,vec3(1.23))*vec3(.94,.81,.68);
          if (!loaded) {
            // Illustrative low-frequency belts while the map is unavailable.
            float lat=abs(st.y-.5);
            float belt=.065*sin(98.*lat)+.027*sin(309.*lat);
            base=mix(vec3(.94,.72,.46),vec3(.36,.28,.18),smoothstep(.05,.4,lat))*(1.+belt);
          }
          vec3 rgb=base*(.019+1.38*transmission*smoothstep(-.13,.9,day));
          rgb+=vec3(.49,.43,.33)*rim*smoothstep(-.1,.54,day);
          float night=smoothstep(.39,.93,-sun.z);
          float arc=pow(max(0.,dot(-normalize(eye),sun)),22.);
          // Ring shine is strongest toward low latitudes. Keep the
          // reconstructed night bands indirect even in deep shadow.
          float belt=exp(-3.7*abs(p.y))*(.58+.42*max(N.z,0.));
          rgb+=night*(base*vec3(.083,.098,.15)*belt+vec3(1.,.65,.34)*rim*rim*(.09+1.65*arc));
          gl_FragColor=vec4(rgb,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}
        />
      </mesh>
      <mesh name="Sun beyond Encke" frustumCulled={false} renderOrder={-22}>
        <sphereGeometry args={[440,48,24]}/>
        <shaderMaterial uniforms={horizon} side={BackSide} transparent blending={AdditiveBlending} depthWrite={false}
          vertexShader={`
            varying vec3 ray;
            void main(){
              ray=position;
              gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
              gl_Position.z=gl_Position.w;
            }`}
          fragmentShader={`
            varying vec3 ray;
            ${light}
            uniform float resolved;
            void main(){
              vec3 d=normalize(ray);
              float a=length(d-sun);
              float h=length(normalize(d/vec3(1.,${polarRadius},1.)).xy)-${Math.sin(angularRadius)};
              float limb=exp(-max(0.,h)*110.)*step(d.z,0.)*smoothstep(.39,.93,-sun.z);
              float halo=.42*exp(-a*19.)+2.1*exp(-a*112.);
              float disc=1.-smoothstep(.001,.0035,a);
              float glow=(halo*sunlight+disc*2.)+limb*(.09+.69*exp(-a*5.));
              gl_FragColor=vec4(vec3(1.,.81,.54)*glow,resolved);
            }`}
        />
      </mesh>
      <ApproachSheet view={view} map={rings} />
      <group ref={near}>
      {/* The unresolved A ring beyond the local field. Project the top of
        the distant layer towards eye level as the visitor rises. */}
      <mesh renderOrder={-20}>
        <cylinderGeometry args={[146, 146, 292, 128, 1, true, Math.PI / 2, Math.PI]} />
        <shaderMaterial
          side={BackSide}
          transparent
          depthWrite={false}
          uniforms={horizon}
          vertexShader={`
          varying vec3 p;
          void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
        `}
          fragmentShader={`
          uniform float altitude, resolved, sunlight, elapsed;
          varying vec3 p;
          float grain(vec2 point) {
            vec3 v=fract(point.xyx*vec3(.1031,.103,.0973));
            v+=dot(v,v.yzx+33.33);
            return fract((v.x+v.y)*v.z);
          }
          float rough(vec2 uv) {
            vec2 i=floor(uv),f=fract(uv);
            f=f*f*(3.-2.*f);
            return mix(mix(grain(i),grain(i+vec2(1.,0.)),f.x),
              mix(grain(i+vec2(0.,1.)),grain(i+1.),f.x),f.y);
          }
          void main(){
            float y=p.y+altitude;
            // A grazing ray crosses more unresolved layers than a steep one.
            // Feather the boundary toward the vanishing plane instead of
            // ending the distant field in a straight, opaque stripe.
            float top=max(3.,altitude);
            float edge=smoothstep(-5.-8.*altitude,-2.,y)*(1.-smoothstep(top-2.,top+.35,y));
            float rim=smoothstep(-2.,4.,y);
            float density=edge*smoothstep(0.,9.,-p.z);
            // Beyond the resolved pieces, sample the lower layer at the
            // ray's intersection with the ice. Fade at the gap and at
            // subpixel sizes. This stays inside the same stereo draw.
            vec2 floorIce=p.xz*((altitude+2.)/max(1.,-p.y));
            floorIce.x-=${shear * 20}*floorIce.y*elapsed;
            float footprint=length(fwidth(floorIce));
            float resolvedGrain=1.-smoothstep(.18,1.,footprint);
            if(density<.001)discard;
            vec2 uv=vec2(atan(p.x,-p.z)*146.,p.y)*vec2(1.3,4.);
            float flecks=rough(uv)*.7+rough(uv*.41)*.3;
            float lower=(1.-smoothstep(-19.,-2.,y))*smoothstep(0.,5.,altitude);
            if(lower>0.){
              float clumps=mix(.5,rough(floorIce*.61),1.-smoothstep(.5,2.,footprint));
              float grit=mix(.5,rough(floorIce*2.2),resolvedGrain);
              flecks=mix(flecks,clumps*.4+grit*.6,lower);
              density*=mix(1.,smoothstep(.31,.64,flecks)*smoothstep(14.,38.,-floorIce.y),lower);
            }
            float sweep=rough(vec2(p.x*.029,p.y*1.6));
            float unresolved=smoothstep(2.,max(5.,altitude),y);
            vec3 c=mix(vec3(.024,.028,.038),vec3(.38,.32,.24),rim)
              *mix(.12+flecks*flecks*2.6+.34*sweep,.93,unresolved);
            density*=mix(.63+.37*smoothstep(.15,.53,flecks),1.,unresolved);
            c*=mix(vec3(.09,.16,.31),vec3(1.),sunlight);
            gl_FragColor=vec4(c,.98*density*resolved);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`}
        />
      </mesh>
      <group ref={field}>
        <Encounter crystals={crystals} view={view} />
        <Ice crystals={crystals} near={4.4} far={16} size={1.13} count={97} detail={6} view={view} />
        <Ice crystals={crystals} near={4.4} far={36} size={0.21} count={1750} detail={1} view={view} />
        <Ice crystals={crystals} near={14} far={66} size={1.38} count={1100} detail={2} view={view} />
        <Ice crystals={crystals} near={7} far={135} size={0.088} count={9500} detail={0} view={view} />
        <Ice crystals={crystals} near={40} far={138} size={1.55} count={6800} detail={0} view={view} />
      </group>
      </group>
    </group>
  );
}

function orient(camera: PerspectiveCamera, aspect: number, view: RingVisit) {
  camera.aspect = aspect;
  camera.fov = aspect < 0.9 ? 86 : 65;
  if (view.lens !== 1 && !view.diagram && !view.comparingBounce)
    camera.fov = 2 * Math.atan(Math.tan(camera.fov * Math.PI / 360) / view.lens) * 180 / Math.PI;
  // Keep both outgoing paths inside a narrow portrait frame.
  if (view.comparingBounce)
    camera.fov = Math.max(camera.fov, Math.min(120, 2 * Math.atan(.78 / aspect) * 180 / Math.PI));
  if (view.diagram) {
    const span = view.showingPhoto ? Math.max(.53,.54/aspect) : (aspect < 0.9 ? 0.82 : 0.58) / view.diagram.zoom;
    camera.fov = (2 * Math.atan(span) * 180) / Math.PI;
    camera.rotation.set(0, 0, 0);
  } else camera.rotation.set(view.pitch, view.angle, 0, 'YXZ');
  camera.updateProjectionMatrix();
}

export function EdgeLayer({ view, onDrawn }: { view: RingVisit; onDrawn?: () => void }) {
  const scene = useMemo(() => new Scene(), []);
  const camera = useMemo(() => new PerspectiveCamera(65, 1, 0.03, 500), []);
  const study = view.study;
  useEffect(() => {
    if (!study) return;
    // Test the visible debris, including the tips of the stream after a
    // drag or zoom. Keep a minimum finger-sized target on small fragments.
    const point = new Vector3();
    return study.bindPick((x, y) => {
      for (const name of ['Ice moon fragments', 'Wide ice moon fragments']) {
        const m = scene.getObjectByName(name) as Mesh | undefined;
        if (!m) continue;
        const centers = m.geometry.getAttribute('center');
        const radii = m.geometry.getAttribute('radius');
        const projection = innerHeight * camera.projectionMatrix.elements[5] * 0.5 * m.parent!.scale.x;
        for (let i = 0; i < centers.count; i++) {
          point.fromBufferAttribute(centers, i).applyMatrix4(m.matrixWorld);
          const reach = 13 + (projection * radii.getX(i)) / -point.z;
          point.project(camera);
          if (Math.hypot((1 + point.x) * innerWidth * 0.5 - x, (1 - point.y) * innerHeight * 0.5 - y) < reach)
            return name === 'Ice moon fragments' ? 'close' : 'wide';
        }
      }
      return false;
    });
  }, [study, camera, scene]);
  useFrame(({ gl, size }) => {
    orient(camera, size.width / size.height, view);
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(scene, camera);
    // Release the launch frame after the local pass, never the orbit pass.
    // The flight itself takes several seconds and should remain visible.
    if (onDrawn && view.hasSurface) onDrawn();
  }, 10);
  return createPortal(
    <>
      <color attach="background" args={['#020308']} />
      <RealisticStarField sizeScale={0.93} />
      <RingIce view={view} />
    </>,
    scene,
  );
}
