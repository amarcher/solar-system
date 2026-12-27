import { solarShadow } from '../../components/scene/solarShadow';
import { rockMaterial } from './rockMaterial';
import { rockyWorld } from './rockyWorld';
import { heights, datedShadow } from './datedLight';
import { horizons, type DawnLight } from './sunrise';
import { tycho, east, lunarNorth } from './tycho';
import { Color, Vector3, Vector4, type MeshStandardMaterial } from 'three';
import type { Moon, Planet } from '../../types/celestialBody';
import { transitRadius } from './ioTransit';
import { outerLight, outerRelief } from './outerIce';
import { iceEdges, iceSampler } from './headsetIce';
import { moonVisualRadius } from '../../utils/moonFraming';
import { getPlanetPosition, getMoonPosition } from '../../utils/planetPositions';

// Parallel rays match the local Explore lamp. The compressed distances
// illustrate transits and eclipses, and are not an ephemeris.
export function localLight(planet: Planet, ice?: import('three').Data3DTexture) {
  const sun = new Vector3();
  const parent = new Vector4();
  const casters = Array.from({ length: 4 }, () => new Vector4(0, 0, 0, 0));
  const air =
    planet.id === 'earth'
      ? '#62b8ff'
      : planet.id === 'mars'
        ? '#e89b67'
        : planet.id === 'venus'
          ? '#ffdfa6'
          : planet.category.endsWith('giant')
            ? planet.color
            : '#000000';
  const dawnUniforms = {
    localSun: { value: new Vector3() },
    solarRadius: { value: 0 },
    eclipseLight: { value: 1 },
    shadowGain: { value: 1 },
    sunDegrees: { value: -1 },
    rimMap: { value: horizons?.rim },
    floorMap: { value: horizons?.floor },
    craterUp: { value: tycho },
    craterEast: { value: east },
    craterNorth: { value: lunarNorth },
  };
  const terrainTravel = { value: 0 };
  const uniforms = {
    terrainTravel,
    solarDirection: { value: sun },
    localParent: { value: parent },
    localMoons: { value: casters },
    airTint: { value: new Color(air) },
    bounceTint: { value: new Color(planet.color).lerp(new Color('#fff'), 0.47) },
  };
  function update(major: Moon[], dawn?: DawnLight, pass = false, stagedSun?: Vector3, radiusBoost = 0, disk?: import('./jupiterDisk').JupiterDisk) {
    const center = getPlanetPosition(planet.id),
      source = getPlanetPosition('sun');
    if (!center) return;
    if (stagedSun) sun.copy(stagedSun);
    else if (source) sun.subVectors(source, center).normalize();
    else return;
    dawnUniforms.sunDegrees.value = dawn?.angle ?? -1;
    dawnUniforms.solarRadius.value = 0;
    if (dawn?.sky && heights) {
      sun.copy(dawn.direction);
      dawnUniforms.localSun.value.copy(dawn.sky.sun.direction);
      dawnUniforms.solarRadius.value = dawn.sky.sun.radius;
      dawnUniforms.eclipseLight.value = dawn.sky.sunlight;
      dawnUniforms.shadowGain.value = dawn.shadowGain ?? 1;
      dawnUniforms.sunDegrees.value = Math.max(0, dawn.angle);
      dawnUniforms.rimMap.value = heights.rim;
      dawnUniforms.floorMap.value = heights.floor;
    } else if (dawn && horizons) {
      sun.copy(dawn.direction);
      dawnUniforms.rimMap.value = horizons.rim;
      dawnUniforms.floorMap.value = horizons.floor;
    }
    parent.set(center.x, center.y, center.z, planet.visualRadius + radiusBoost);
    // The resonance view hides Callisto. Clear unused slots on the same
    // uniform array so a hidden moon cannot keep casting a shadow.
    for (let i = 0; i < casters.length; i++) {
      const moon = major[i];
      const shown = moon && disk?.caster(moon.id);
      const p = shown?.center ?? (moon && getMoonPosition(moon.id));
      if (p)
        casters[i].set(
          p.x,
          p.y,
          p.z,
          shown?.radius ?? (pass && moon.id === 'io' ? transitRadius(moon.diameter) : moonVisualRadius(moon.diameter)),
        );
      else casters[i].w = 0;
    }
    disk?.setLight(major, casters, parent, sun);
  }
  function material(layer: 'planet' | 'satellite' | 'cloud' | 'terrain') {
    const field = layer === 'terrain' ? ice : undefined;
    const satellite = layer === 'satellite' || (layer === 'terrain' && !rockyWorld(planet.id));
    const mutual = satellite && planet.id === 'jupiter';
    const receiver = mutual ? 'varying vec3 receiverCenter;\n' : '';
    const compile = (shader: Parameters<MeshStandardMaterial['onBeforeCompile']>[0]) => {
      Object.assign(shader.uniforms, uniforms);
      if (field) shader.uniforms.iceField = {value:field};
      const lunar = layer === 'terrain' && planet.id === 'earth';
      if (lunar) Object.assign(shader.uniforms, dawnUniforms);
      shader.vertexShader =
        receiver + 'varying vec3 localPoint;\nvarying vec3 patchPoint;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
    #include <begin_vertex>
    localPoint=(modelMatrix*vec4(transformed,1.)).xyz;
    ${mutual ? 'receiverCenter=modelMatrix[3].xyz;' : ''}
    #ifdef PEAK_TILE
      patchPoint=moonPosition;
    #else
      patchPoint=transformed;
    #endif
    ${
      layer === 'terrain'
        ? `
    // Sink the outer streamed annulus beneath the continuous globe.
    float rangeToEye=length(cameraPosition-localPoint)/length(patchPoint);
    transformed-=patchPoint*(.015*smoothstep(.135,.177,rangeToEye));
    `
        : ''
    }
   `,
        );
      if (layer === 'terrain') {
        shader.vertexShader =
          `
          #ifdef PEAK_TILE
            attribute vec3 moonPosition;
          #endif
          #ifdef NEAR_TERRAIN
            attribute vec3 base_position, base_normal, base_color;
          #endif
        ` +
          shader.vertexShader
            .replace(
              '#include <color_vertex>',
              `
            #include <color_vertex>
            #ifdef NEAR_TERRAIN
              float distanceToGround = length((modelViewMatrix*vec4(position,1.)).xyz)/length(position);
              float blendTerrain = smoothstep(.009,.017,distanceToGround);
              vColor.rgb = mix(vColor.rgb,base_color,blendTerrain);
            #endif
          `,
            )
            .replace(
              '#include <beginnormal_vertex>',
              `
            #include <beginnormal_vertex>
            #ifdef NEAR_TERRAIN
              objectNormal = mix(objectNormal,base_normal,blendTerrain);
            #endif
          `,
            )
            .replace(
              '#include <begin_vertex>',
              `
            #include <begin_vertex>
            #ifdef NEAR_TERRAIN
              transformed = mix(transformed,base_position,blendTerrain);
            #endif
          `,
            );
      }
      shader.fragmentShader =
        receiver + declarations +
        (lunar ? dawnShader : '') +
        (field ? iceSampler : layer === 'terrain' ? (planet.id === 'mars' ? marsNoise : surfaceNoise) : '') +
        shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          `
   #include <lights_fragment_end>
   vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
   float lightFraction=1.;
   ${satellite ? moonLight : planetLight}
   ${mutual ? mutualShadow : ''}
   ${lunar ? 'if(sunDegrees>=0.) lightFraction=morningVisibility();' : ''}
   reflectedLight.directDiffuse*=lightFraction;
   reflectedLight.directSpecular*=lightFraction;
   ${
     lunar
       ? `
   if(solarRadius>0.) {
     vec3 copper=diffuseColor.rgb*vec3(.36,.076,.028)*(.17+.83*max(0.,dot(nWorld,solarDirection)));
     reflectedLight.indirectDiffuse=shadowGain*mix(copper,reflectedLight.indirectDiffuse,smoothstep(0.,.12,eclipseLight));
   }`
       : ''
   }
   ${layer === 'planet' ? haze : ''}
   ${layer === 'terrain' ? (planet.id === 'jupiter' ? frost : grain) : ''}
   ${layer === 'terrain' && rockyWorld(planet.id) ? `
    vec3 strata=normalize(patchPoint)*4200.;
    float grit=crystals(strata)+.58*crystals(strata*3.4)+.24*crystals(strata*12.);
    float textureGain=1.+.48*grit*(1.-smoothstep(.04,.33,length(fwidth(strata))));
    reflectedLight.directDiffuse*=textureGain;
    reflectedLight.indirectDiffuse*=textureGain;
    reflectedLight.directSpecular*=.06;
   ` : ''}
   ${layer === 'terrain' && (planet.id === 'venus' || planet.id === 'mars') ? `
    float path=length(cameraPosition-localPoint)/length(patchPoint);
    float transmission=exp(-path*${planet.id === 'venus' ? '61.' : '22.'});
    float daylight=smoothstep(-.19,.22,dot(normalize(localPoint-localParent.xyz),solarDirection));
    reflectedLight.directDiffuse*=transmission;
    reflectedLight.directSpecular*=transmission;
    reflectedLight.indirectDiffuse*=transmission;
    totalEmissiveRadiance+=(1.-transmission)*(.012+daylight)*${planet.id === 'venus' ? 'vec3(.99,.48,.094)' : 'vec3(.95,.52,.32)'};
   ` : ''}
   `,
        );
      if (layer === 'terrain' && rockyWorld(planet.id)) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\n' + rockMaterial(planet.id),
        );
      }
      if (layer === 'terrain' && planet.id === 'jupiter') {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\n' + surfaceRelief,
        );
      }
    };
    return {
      onBeforeCompile: compile,
      customProgramCacheKey: () => 'pilot-light-' + layer + '-' + planet.id + (field ? '-headset-ice' : ''),
    };
  }
  return {
    update,
    parent,
    sun,
    planet: material('planet'),
    satellite: material('satellite'),
    cloud: material('cloud'),
    terrainTravel,
    terrain: material('terrain'),
  };
}
export type LocalLight = ReturnType<typeof localLight>;

const declarations = `
 varying vec3 localPoint;
 varying vec3 patchPoint;
 uniform float terrainTravel;
 uniform vec3 solarDirection, airTint, bounceTint;
 uniform vec4 localParent,localMoons[4];
 ${solarShadow}
 float sunlightPast(vec4 blocker) {
   return solarVisibility(blocker,localPoint,solarDirection);
 }
`;
const planetLight = `
 for(int i=0;i<4;i++) lightFraction*=sunlightPast(localMoons[i]);
`;
// The moon globe and all its Jovian relief tiles share the same origin.
// Exclude the receiver by center, even when relief or exaggerated tidal
// deformation moves a surface point outside the nominal sphere.
const mutualShadow = `
 for(int i=0;i<4;i++){
   vec4 caster=localMoons[i];
   if(caster.w>0. && distance(caster.xyz,receiverCenter)>.5*caster.w)
     lightFraction*=sunlightPast(caster);
 }
`;
const moonLight = `
 lightFraction=sunlightPast(localParent);
 vec3 toParent=localParent.xyz-localPoint;
 float sizeRatio=localParent.w/max(length(toParent),.0001);
 vec3 incoming=normalize(toParent);
 float phase=.5+.5*dot(-incoming,solarDirection);
 float fill=min(.34,1.7*sizeRatio*sizeRatio)*phase*max(dot(nWorld,incoming),0.);
 reflectedLight.indirectDiffuse+=diffuseColor.rgb*bounceTint*fill;
`;
const haze = `
 float incidence=dot(nWorld,solarDirection);
 float rim=1.-saturate(dot(normal,normalize(vViewPosition)));
 float day=smoothstep(-.18,.27,incidence);
 float dusk=exp(-abs(incidence)*12.);
 vec3 sky=mix(airTint,vec3(1.,.36,.12)*length(airTint),.52*dusk);
 totalEmissiveRadiance+=sky*(.07+day*lightFraction)*(.16*pow(rim,2.)+.92*pow(rim,6.));
`;
const grain = `
 // Regolith with mottled patches and fine dust that fades in the distance.
 vec3 q=patchPoint*125000.;
 float footprint=length(fwidth(q));
 float grain=1.+.26*crystals(q)*(1.-smoothstep(.45,1.5,footprint));
 grain+=.48*crystals(q*5.3)*(1.-smoothstep(.09,.27,footprint));
 grain+=.55*crystals(q*22.)*(1.-smoothstep(.02,.065,footprint));
 if (footprint < .016) {
   grain+=.42*crystals(q*91.)*(1.-smoothstep(.005,.016,footprint));
   grain+=.39*crystals(q*310.)*(1.-smoothstep(.0015,.005,footprint));
 }
 reflectedLight.directDiffuse*=grain;
 reflectedLight.indirectDiffuse*=grain;
`;

// Body-fixed value noise keeps the surface continuous at skimming distance.
// Interpolate the four corners of each z slice in parallel.
// On the summit the legacy cell strides repeat along (1,-2,1).
// Mix the three lattice coordinates independently to avoid diagonal rows
// of identical dust patches. All octaves stay attached to the planet.
const marsNoise = `
 vec4 marsCorners(uvec3 p) {
   uvec4 x=(p.x+uvec4(0,1,0,1))*0x8da6b343u;
   uvec4 y=(p.y+uvec4(0,0,1,1))*0xd8163841u;
   uvec4 v=x^y^(p.z*0xcb1ab31fu);
   v=(v^(v>>16u))*0x7feb352du;
   v=(v^(v>>15u))*0x846ca68bu;
   return vec4(v^(v>>16u))*(1./4294967296.);
 }
 float crystals(vec3 p) {
   uvec3 cell=uvec3(ivec3(floor(p)));
   vec3 f=fract(p);
   f=f*f*(3.-2.*f);
   vec4 corners=mix(marsCorners(cell),marsCorners(cell+uvec3(0,0,1)),f.z);
   vec2 rows=mix(corners.xz,corners.yw,f.x);
   return mix(rows.x,rows.y,f.y)-.5;
 }
`;
const surfaceNoise = `
 vec4 frostHash(vec4 v) {
   v=fract(v*.1031);
   v*=v+33.33;
   return fract(v*(v+v));
 }
 float crystals(vec3 p) {
   vec3 cell=floor(p), f=fract(p);
   f=f*f*(3.-2.*f);
   vec4 keys=mod(cell.x+vec4(0.,1.,0.,1.),127.)
     +157.*mod(cell.y+vec4(0.,0.,1.,1.),127.);
   vec4 corners=mix(frostHash(keys+313.*mod(cell.z,127.)),
                    frostHash(keys+313.*mod(cell.z+1.,127.)),f.z);
   vec2 rows=mix(corners.xz,corners.yw,f.x);
   return mix(rows.x,rows.y,f.y)-.5;
 }
`;
const plateEdges = `
 // Distances to the two closest plates give branching, broken
 // fractures. Work in moon coordinates to span terrain tile boundaries.
 vec3 slab=q*.086;
 float bend=crystals(slab*2.1)+.38*crystals(slab*5.3);
 #ifdef IO_FLOW
 // Tear the edges along the cooling flow. Resolve the smallest chips
 // only when the camera can see them without shimmer.
 float chip=crystals(slab*7.4)*(1.-smoothstep(.24,.96,footprint));
 vec3 samplePoint=slab*vec3(1.22,.85,.78)+vec3(.48,-.31,.28)*bend
     +vec3(-.085,.065,.116)*chip;
 #else
 // Stagger and shear the fractures so they follow broken sheets.
 float fault=crystals(slab*8.7)*(1.-smoothstep(.4,1.8,footprint));
 vec3 samplePoint=slab*vec3(.73,1.23,.89)+vec3(.34,-.22,.25)*bend
                    +vec3(-.096,.075,.084)*fault;
 #endif
 vec3 cell=floor(samplePoint), offset=fract(samplePoint);
 float first=8., second=8.;
 float detail=1.-smoothstep(.75,4.,footprint);
 if(detail>0.){
   for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) for(int k=-1;k<=1;k++){
     vec3 neighbor=vec3(float(i),float(j),float(k));
     vec3 key=mod(cell+neighbor,127.);
     float seed=dot(key,vec3(1.,157.,313.));
     vec3 delta=neighbor+.12+.76*frostHash(seed+vec4(0.,53.,113.,0.)).xyz-offset;
     float dist=dot(delta,delta);
     second=min(second,max(first,dist));
     first=min(first,dist);
   }
 }
 float edge=sqrt(second)-sqrt(first);
 float blur=footprint*.086;
 float crack=(1.-smoothstep(.0,.037+blur,edge))*(.037/(.037+blur));
 float split=crack*detail*smoothstep(-.36,.28,bend);
 float plates=crystals(slab*.73+vec3(bend*.42))*(1.-smoothstep(3.,15.,footprint));
`;

// Shape the surface normal before Three evaluates its lights. Keep
// cracks continuous across tile edges and use one field for both eyes.
const surfaceRelief = `
 #if defined(JOVIAN_ROCK) && !defined(IO_FLOW)
 ${outerRelief}
 #else
 #ifdef IO_FLOW
 // Use the same minimum footprint in flight and on a paused shared
 // view. Otherwise copying the scene changes the apparent lava heat.
 const float materialScale=171000., minimumFootprint=.18;
 #else
 const float materialScale=360000.;
 float minimumFootprint=.18*terrainTravel;
 #endif
 vec3 q=patchPoint*materialScale;
 float footprint=max(length(fwidth(q)),minimumFootprint);
 #ifdef HEADSET_ICE
 ${iceEdges}
 #else
 ${plateEdges}
 #endif
 #ifdef IO_FLOW
 // Broken clinker ridges above a recessed seam. Preserve broad hills and
 // collision heights while giving the small facets their own lighting.
 float broken=1.-smoothstep(.24,1.7,footprint);
 float shoulder=exp(-12.*abs(edge-.115))*broken;
 float clinker=crystals(q*.48+bend*.87);
 float scoria=crystals(q*1.72+clinker*.51)*(1.-smoothstep(.10,.41,footprint));
 float depthDetail=.068*shoulder*(.93+chip)-.108*split+
    .16*clinker*broken+.039*scoria+.087*plates;
 roughnessFactor=clamp(.78+.22*clinker+.12*split,.6,.99);
 #else
 #ifdef HEADSET_ICE
 vec4 surfaceGrain=packedIce(q*.89+vec3(bend*.35))-.5;
 float chipped=surfaceGrain.x;
 #else
 float chipped=crystals(q*.84+vec3(bend*.35));
 #endif
 float wear=smoothstep(-.16,.35,bend+.43*chipped);
 split*=.48+.48*wear;
 float lip=exp(-14.*abs(edge-.075)) * wear * (1.-smoothstep(.15,.95,footprint));
 float band=crystals(q*vec3(.46,1.7,.43)+vec3(plates*1.3));
 float resolved=1.-smoothstep(.12,.64,footprint);
 float flakes=crystals(q*3.1)*(1.-smoothstep(.045,.21,footprint));
 // Shallow chipped shoulders flank the darker interior of a seam.
 float depthDetail=.031*lip*(1.+chipped)-.046*split
              +resolved*(.054*chipped+.021*band)+.006*flakes;
 roughnessFactor=clamp(.62+.14*plates+.10*band*resolved+.1*split,.49,.83);
 #endif
 vec3 dxSurface=dFdx(-vViewPosition)*materialScale;
 vec3 dySurface=dFdy(-vViewPosition)*materialScale;
 vec3 axisX=cross(dySurface,normal),axisY=cross(normal,dxSurface);
 float area=dot(dxSurface,axisX);
 vec3 grad=(axisX*dFdx(depthDetail)+axisY*dFdy(depthDetail))*sign(area)/max(abs(area),1.e-9);
 #ifdef IO_FLOW
   grad*=.85;
 #endif
 normal=normalize(normal-grad/(1.+length(grad)*1.7));
 #endif
`;

const frost = `
 #if defined(JOVIAN_ROCK) && !defined(IO_FLOW)
 ${outerLight}
 #else
 #ifdef HEADSET_ICE
 float grain=1.+.35*surfaceGrain.y*(1.-smoothstep(.4,1.5,footprint));
 grain+=.44*flakes;
 #else
 float grain=1.+.35*crystals(q)*(1.-smoothstep(.4,1.5,footprint));
 grain+=.44*crystals(q*4.1)*(1.-smoothstep(.1,.37,footprint));
 grain+=.36*crystals(q*16.7)*(1.-smoothstep(.025,.09,footprint));
 #endif
 #ifdef JOVIAN_ROCK
   float bedding=crystals(q*.14)+.35*crystals(q*.61);
   float rough=grain*(1.+.69*bedding*(1.-smoothstep(.9,6.,footprint)));
   // Lift the shaded faces with an exaggerated grazing bounce from
   // Jupiter. Keep the relief legible even during the staged eclipses.
   float exposure=.18+.48*max(0.,dot(nWorld,incoming));
   reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.97,.91,.86)*exposure;
   #ifdef IO_FLOW
     {
     // Blend before the streamed annulus sinks into the continuous globe.
     // Hold the foreground fully opaque even at grazing angles in flight.
     float ioRange=length(cameraPosition-localPoint)/length(patchPoint);
     diffuseColor.a*=1.-smoothstep(.024,.13,ioRange);
     // Hot seams between darker floating crust. Keep all scales
     // body-fixed and progressively average unresolved deposits.
     float fracture=split;
     vec3 crust=normalize(patchPoint)*310.;
     float pixel=length(fwidth(crust));
     float lobes=crystals(crust*2.8);
     float layer=crystals(crust*7.3);
     float resolved=1.-smoothstep(.025,.075,pixel);
     float plates=crystals(crust*16.9+layer*.58)*resolved;
     float shards=crystals(crust*39.7+plates*.42)*(1.-smoothstep(.01,.032,pixel));
     float mottling=crystals(crust*92.1)*(1.-smoothstep(.004,.014,pixel));
     float folds=crystals(crust)+.33*lobes+.10*layer;
     float coarseWidth=clamp(pixel*1.45,.003,.10);
     float jagged=.057*plates+.029*shards+.011*mottling;
     float seam=abs(folds+.12+jagged);
     float zone=smoothstep(.04,.38,crystals(crust*.32));
     float channel=1.-smoothstep(.028,.088+coarseWidth,seam);
     float banks=1.-smoothstep(.055,.20,seam);
     float band=abs(plates+.54*shards+.2*mottling+.04);
     float width=.035+min(.44,pixel*26.);
     float split=(1.-smoothstep(.0,width,band))*.035/width;
     float molten=smoothstep(.016,.074,seam)*.14+
       (1.-smoothstep(.005,.048+coarseWidth,seam))*.86;
     float lid=mix(.32,smoothstep(.01,.24,plates-.48*shards+.15*mottling),resolved);
     float heat=zone*channel*(molten*(1.-.88*lid)+split*1.22);
     heat*=.064/(.061+coarseWidth);
     // Preserve a broad incandescent core when narrow gaps sweep
     // across the eye too fast to resolve individual hot pixels.
     heat=mix(heat,.56*zone*channel*molten,.22);
     // Char the margins. Cooler fractured rafts are lit from below
     // and the exposed cores grade through orange to pale yellow.
     float cinder=clamp(zone*banks*(.68+.48*lid),0.,.94);
     vec3 ash=mix(vec3(1.),vec3(.09,.108,.145),cinder);
     reflectedLight.directDiffuse*=ash;
     reflectedLight.indirectDiffuse*=ash;
     vec3 ember=vec3(.95,.073,.008)*heat;
     ember+=vec3(1.5,.55,.085)*heat*heat;
     ember+=vec3(.26,.031,.003)*zone*banks*banks*(.55+shards);
     // Dark, cooling fragments break up the bright channels. Narrow
     // gaps expose hotter material, with soft red light on adjacent lips.
     float activeFlow=zone*max(channel,.6*banks);
     // Broken cooling lids interrupt the broad hot channel, including
     // where the finer plates have merged into a single pixel.
     float crustFront=crystals(crust*24.3+vec3(layer*.66,lobes*1.2,folds*2.));
     float coverage=(1.-smoothstep(.009,.046,pixel))*
       smoothstep(-.03,.23,crustFront+.48*shards-.15*layer);
     float raft=smoothstep(.025,.19,edge)*broken*smoothstep(-.24,.18,clinker+.42*chip);
     ember*=1.-.62*max(raft,coverage);
     ember+=vec3(1.34,.38,.046)*fracture*activeFlow*.79;
     ember+=vec3(.28,.044,.009)*shoulder*activeFlow*(.7+clinker);
     // The small clinker plates disappear at a grazing angle. Break
     // the wider cooling skin at the intersection of two folded fields.
     // Keep the fissure and its charred lip on the same body-fixed contour.
     float chips=(.26*clinker+.14*chip)*broken;
     float shelf=crustFront+.5*shards+.32*mottling-.16*layer+chips;
     float gap=min(abs(shelf),abs(plates-.42*shards+.21*layer-.65*chips));
     float filterWidth=clamp(pixel*23.,.012,.22);
     float cut=1.-smoothstep(.005,.035+filterWidth,gap);
     float exposed=cut*.052/(.052+filterWidth);
     float lip=smoothstep(.028,.088+filterWidth,gap)*(1.-smoothstep(.09,.20+filterWidth,gap));
     float skin=(1.-smoothstep(.004,.025,pixel))*smoothstep(.075,.65,activeFlow);
     float cooled=skin*smoothstep(-.18,.075,shelf)*(1.-cut);
     ember*=vec3(1.)-vec3(.79,.59,.54)*cooled;
     ember+=vec3(1.05,.112,.012)*exposed*skin*(.055+1.32*heat);
     vec3 soot=vec3(1.)-vec3(.45,.22,.18)*cooled;
     reflectedLight.directDiffuse*=soot;
     reflectedLight.indirectDiffuse*=soot;
     ember+=vec3(.022,.003,.001)*lip*skin;
     totalEmissiveRadiance+=ember;
     rough*=max(.22,1.+.86*plates+.53*shards+.38*mottling);
     }
   #endif
   grain=rough;
 #endif
 #ifdef IO_FLOW
   // Cool slabs interrupt the glow. Only resolve the narrow incandescent
   // edges in the foreground where the cracks cover several pixels.
   float rim=split*(1.-smoothstep(.12,.65,footprint));
   totalEmissiveRadiance*=.83+.17*(1.-detail)+rim*1.8;
   grain=mix(grain,1.,.22);
   float ledge=shoulder*(.65+.7*clinker);
   float pits=clamp(.5-.86*clinker-.64*scoria,0.,1.)*broken;
   vec3 plateTint=vec3((1.-.84*split)*(1.+.36*ledge-.37*pits+.21*scoria));
 #else
   #ifdef ICE_ASCENT
     // Hand the horizon to the orbital mosaic before the edge of the
     // local ice patch reaches the middle of the shot.
     float iceRange=length(cameraPosition-localPoint)/length(patchPoint);
     diffuseColor.a*=1.-smoothstep(.033,.133,iceRange);
   #endif
   // A cool diffuse return keeps the unlit wall legible. Let the
   // exposed lips catch a little more light than the weathered field.
   vec3 plateTint=mix(vec3(1.),vec3(.17,.31,.42),split);
   plateTint+=vec3(.27,.38,.49)*lip;
   float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
   float iceBounce=.012+.027*max(0.,dot(nWorld,incoming))+.014*grazing*grazing;
   reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.49,.83,1.)*iceBounce;
   // Compress exposure in shadow to retain blue fissures in Jupiter's
   // reflected light. Keep the specular highlight tied to direct sunlight.
   reflectedLight.indirectDiffuse*=1.+(1.-lightFraction)*(1.12+.64*max(0.,dot(nWorld,incoming)));
   grain*=1.+.19*band*resolved+.18*flakes;
 grain=mix(grain,1.,terrainTravel*mix(.14,.54,smoothstep(.08,.45,reflectedLight.directDiffuse.g)));
   reflectedLight.directSpecular*=.7+.45*lip;
 #endif
 plateTint*=1.+.49*plates+.36*bend*detail;
 #ifdef IO_FLOW
   plateTint=mix(plateTint,vec3(.87),.14);
 #elif !defined(JOVIAN_ROCK)
   plateTint=mix(plateTint,vec3(1.),.21*terrainTravel*smoothstep(.08,.45,reflectedLight.directDiffuse.g));
 #endif
 reflectedLight.directDiffuse*=grain*plateTint;
 reflectedLight.indirectDiffuse*=grain*plateTint;
 #endif
`;

// Angular horizon maps store tenths of degrees above Tycho's tangent plane.
// A half-degree solar disk gives a smooth penumbra as each ridge clears.
const dawnShader = `
 uniform float sunDegrees, shadowGain;
 uniform sampler2D rimMap,floorMap;
 uniform vec3 craterUp,craterEast,craterNorth;
 ${datedShadow}
 float morningVisibility(){
   vec3 p=normalize(patchPoint);
   vec2 xy=1737400.*vec2(dot(p,craterEast),-dot(p,craterNorth))/dot(p,craterUp);
   if(solarRadius>0.)return datedVisibility(xy);
   vec2 region=xy/(128.*1024.)+.5;
   vec2 local=((xy+vec2(8000.,2600.))/4.+.5)/vec2(2048.,3584.);
   float rim=texture2D(rimMap,region).r;
   float floorAngle=texture2D(floorMap,local).r;
   vec2 edge=min(local,1.-local);
   float horizon=25.5*mix(rim,floorAngle,smoothstep(0.,.02,min(edge.x,edge.y)));
   float inside=1.-smoothstep(.45,.5,max(abs(region.x-.5),abs(region.y-.5)));
   return mix(1.,smoothstep(-.266,.266,sunDegrees-horizon),inside);
 }
`;
