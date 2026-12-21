import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, DataTexture, LinearFilter, RepeatWrapping, Vector3, type Group } from 'three';
import { earthNightMap } from '../../data/textureManifest';
import { usePlanetTexture, useTexturePath } from '../../utils/textures';
import { useGraphicsQuality } from '../../performance/useGraphicsQuality';
import { skyBand, bearings, loadSkyCoast, skyCoast } from '../../astronomy/skyCoast';
import { loadSkyRelief, skyline } from '../../astronomy/skyRelief';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { foothills } from './earthFoothills';
import { celestialVertex } from './celestialShaders';

// View-aligned sky dome. Keep the upper edge at or below the geometric
// horizon. Low finder targets must remain visible at every observing site.
const fragment = `
  varying vec3 vDirection;
  uniform sampler2D shores;
  uniform float day, offset, visibility;
  uniform vec3 sun, moon;
  uniform float illumination, drift;
  float hash(vec2 p) {
    vec3 v = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    v += dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  float noise(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  // Wrap the lattice, including its neighbour at the south seam.
  float crestNoise(vec2 p){
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    float l=mod(i.x,512.), r=mod(i.x+1.,512.);
    return mix(mix(hash(vec2(l,i.y)),hash(vec2(r,i.y)),f.x),
               mix(hash(vec2(l,i.y+1.)),hash(vec2(r,i.y+1.)),f.x),f.y);
  }
  float ridge(vec2 p) {
    return .52*noise(p)+.27*noise(2.3*p)+.14*noise(5.7*p)+.07*noise(14.*p);
  }
  ${foothills}
  void main(){
    vec3 d=normalize(vDirection);
    vec2 compass=d.xz/max(.0001,length(d.xz));
    float angle=atan(d.x,-d.z);
    float bearing=angle/6.2831853+.5/${bearings}.;
    vec4 coast=texture2D(shores,vec2(bearing,1./6.));
    vec4 region=texture2D(shores,vec2(bearing,.5));
    vec4 profile=texture2D(shores,vec2(bearing,5./6.));
    float city=smoothstep(.012,.65,region.a)*(1.-smoothstep(.015,.68,day));
    vec2 terrain=compass*5.+offset;
    float h=d.y;
    float aa=max(.0005,fwidth(h));
    float facing=max(0.,dot(compass,sun.xz)/max(.001,length(sun.xz)));
    float dusk=smoothstep(-.24,-.055,sun.y)*(1.-smoothstep(.025,.28,sun.y));
    float glow=dusk*(.06+.44*pow(facing,4.)+.5*pow(facing,26.));
    vec3 veil=mix(vec3(.016,.032,.078),vec3(.65,.78,.92),day);
    veil=mix(veil,vec3(1.,.52,.24),glow*.87);
    float band=exp(-max(0.,h)*6.);
    float glare=pow(max(0.,dot(d,sun)),48.);
    vec3 air=veil+vec3(1.,.62,.24)*(.33*glow*band+glare*.46*day);
    float opacity=min(.94,band*(.52+.32*day+.24*glow)+.31*glare*day);
    // Opposite the Sun, Earth's shadow climbs through the atmosphere.
    // The diffuse fringe sits above the antisolar point. Its apparent
    // height and width are illustrative, as is the clear-air palette.
    float anti=max(0.,-dot(compass,sun.xz));
    // The pink fringe fades first. Keep the land and lower sky in shadow
    // as daylight falls, or the ground brightens again during playback.
    float blueHour=smoothstep(.0,.033,-sun.y)*day/(day+.04);
    float twilight=1.-smoothstep(.065,.138,-sun.y);
    float arch=blueHour*anti*(.45+.55*anti);
    float edge=max(0.,-sun.y)*(.65+1.12*anti);
    float width=.050+.55*edge;
    float rose=twilight*(1.-smoothstep(.0,width*1.65,abs(h-edge-.72*width)));
    float shadowMask=1.-smoothstep(edge-.062,edge+.045,h);
    vec3 shadow=mix(vec3(.065,.108,.21),vec3(.19,.245,.38),smoothstep(.0,.1,h));
    shadow*=min(1.,.12+1.72*day);
    vec3 duskAir=mix(air,shadow,shadowMask);
    duskAir=mix(duskAir,vec3(.92,.36,.40),rose*.70);
    air=mix(air,duskAir,arch);
    opacity=mix(opacity,.91,arch*max(shadowMask,rose));
    // Broad skyglow follows the same azimuth as the lights below it.
    vec3 amber=vec3(1.,.49,.19);
    air+=amber*(.075*city*exp(-max(0.,h)*9.));
    float light=illumination*(1.-smoothstep(.01,.55,day));
    vec3 silver=vec3(.56,.74,1.);
    float halo=pow(clamp(dot(d,moon),0.,1.),90.);
    air+=silver*light*(.014+.13*halo);
    opacity+=light*halo*.14*(1.-opacity);
    vec2 water=d.xz/max(.017,-h);
    vec2 q=water*vec2(7.,21.);
    float footprint=length(fwidth(q));
    float lampSize=max(340.*fwidth(h),326.*length(fwidth(compass)));
    float filterWidth=max(fwidth(h)*185.,length(fwidth(compass))*82.);
    float pixel=max(aa,length(fwidth(compass)));
    if(h>aa){
      gl_FragColor=vec4(air,opacity);
      #include <colorspace_fragment>
      return;
    }

    // Ray intersection with an illustrative water plane. Filter the
    // shrinking ripples near the horizon instead of sampling subpixels.
    float resolved=smoothstep(.018,.078,-h);
    float detail=(1.-smoothstep(.24,2.4,footprint))*resolved;
    float wave=(noise(q)-.5)*detail;
    float swell=(noise(q*.19)-.5)*resolved*(1.-smoothstep(.8,5.,footprint));
    float slope=.043*wave+.035*swell;
    float fresnel=pow(clamp(1.+h+slope,0.,1.),5.);
    vec3 sea=mix(vec3(.008,.023,.047),vec3(.052,.19,.245),day);
    sea=mix(sea,veil,.74*fresnel);
    float reflected=1.-smoothstep(.0,width*1.9,abs(-h+slope-edge-.72*width));
    sea=mix(sea,mix(shadow,vec3(.85,.35,.41),reflected*twilight*.67),arch*fresnel);
    float sparkle=pow(max(0.,dot(reflect(d,normalize(vec3(.62*slope,1.,slope))),sun)),310.);
    sea+=vec3(1.,.8,.52)*day*sparkle*.92;
    sea+=vec3(1.,.46,.16)*glow*pow(facing,64.)*fresnel*(.3+wave+.7*swell);
    sea*=1.+.29*wave+.34*swell;

    // A column of glints on facets sloping toward the Moon. Horizontal
    // streaks stay anchored to the compass as the observer turns. Fade
    // unresolved crests into the mean reflection at the horizon.
    if(light>.001){
      vec3 halfRay=d-moon;
      float bend=length(halfRay.xz)/max(.01,-halfRay.y);
      vec2 ripples=vec2(angle*(512./6.2831853),h*185.);
      float swellHeight=noise(compass*12.+h*14.);
      float facets=.68*crestNoise(ripples+vec2(swell*1.3,drift+swellHeight*1.8))
                  +.32*crestNoise(ripples*2.+vec2(.7*drift,-drift+wave));
      float crests=smoothstep(.5,.81,facets+.11*swell);
      crests=mix(.17,crests,smoothstep(.003,.064,-h)*(1.-smoothstep(.32,1.4,filterWidth)));
      float path=exp(-31.*bend*bend);
      float spread=exp(-4.*bend*bend);
      sea+=silver*light*(.009+.014*swell+(.026+.16*crests)*spread+(.038+.91*crests)*path);
    }

    // Regional crests sit behind a finer, illustrative foreground.
    // Keep open ocean untouched even near a mountainous coast.
    float onLand=step(.5,coast.a);
    float relief=(255.*coast.a-128.*onLand)/127.;
    float scale=.12+1.15*relief;
    float back=max(coast.b,coast.g*.8);
    float farLine=-.001-.048*scale*(1.-ridge(terrain))*back;
    float midLine=-.008-.088*scale*(1.-ridge(terrain*1.5+17.));
    float nearLine=-.034-.18*scale*(1.-ridge(terrain*2.8-9.));
    float mapped=profile.a*profile.b*smoothstep(.05,.35,back);
    float crags=crestNoise(vec2(bearing*512.,3.))-.5;
    farLine=mix(farLine,min(-.001,-.004-.28*profile.r+.008*crags),mapped);
    midLine=mix(midLine,min(-.003,-.026-.32*profile.g+.014*crags),mapped);
    nearLine=mix(nearLine,min(midLine-.038,-.135-.125*profile.g+.065*(ridge(terrain*1.65)-.5)),mapped);
    float farMask=smoothstep(.08,.65,back)*(1.-smoothstep(farLine-aa,farLine+aa,h));
    float midMask=smoothstep(.08,.64,max(coast.g,coast.r))*(1.-smoothstep(midLine-aa,midLine+aa,h));
    float nearMask=smoothstep(.26,.85,coast.r)*(1.-smoothstep(nearLine-aa,nearLine+aa,h));
    vec3 shade=mix(vec3(.003,.007,.016),vec3(.059,.115,.128),day);
    vec3 pigment=pow(region.rgb,vec3(1.75));
    shade=mix(shade,pigment*vec3(.82,.91,1.)+vec3(.014,.022,.034),
              .86*day*smoothstep(.02,.16,region.g));
    // Compress detail toward the skyline and stretch it across contours.
    vec2 plain=compass*(2.2/(.09-h))+offset;
    float slopeNoise=ridge(terrain*1.3+plain*.72);
    float sunward=dot(compass,sun.xz);
    float fold=ridge(plain*3.6+terrain*7.+slopeNoise*2.);
    float patchLight=.52+.68*slopeNoise+.19*fold-.15*sunward;
    shade+=silver*light*(.003+.019*max(0.,slopeNoise+.38*fold-.24*dot(compass,moon.xz)));
    shade*=patchLight;
    vec3 hill=mix(shade,veil,.33+.085*smoothstep(-.18,0.,h));
    // Oblique bands of light along flanks move with the Sun, while
    // the ridgeline itself is stationary when the clock advances.
    vec2 flank=vec2(bearing*512.,h*130.);
    float folds=crestNoise(vec2(flank.x+flank.y*.35,flank.y*.17));
    float side=dot(vec2(-compass.y,compass.x),sun.xz);
    vec2 left=texture2D(shores,vec2(bearing-2./512.,5./6.)).rg;
    vec2 right=texture2D(shores,vec2(bearing+2./512.,5./6.)).rg;
    vec2 grade=clamp((right-left)*10.,-1.,1.);
    float face=.5+side*(grade.x+.65*(folds-.5));
    hill*=1.+mapped*day*(face-.5)*.86;
    shade*=1.+mapped*day*side*(grade.y+.5*(folds-.5))*.5;
    // Small gullies follow the descent of the sampled flank. Wrap
    // around south, and fade these illustrative details at low resolution.
    float drainage=flank.x+grade.x*flank.y*.48+folds*.64;
    float cuts=crestNoise(vec2(drainage,flank.y*.12));
    float grit=crestNoise(vec2(flank.x*4.+2.*cuts,flank.y*.67));
    float rock=(cuts-.5)*.34+(grit-.5)*.25;
    float textureLight=mapped*day*(1.-smoothstep(.6,2.,filterWidth));
    hill*=1.+rock*textureLight;
    shade*=1.+rock*textureLight*.65;
    float meadow=noise(plain*12.+terrain*7.)-.5;
    vec2 shrub=vec2(flank.x*8.,h*780.);
    float leaf=crestNoise(shrub)-.5;
    shade*=1.+textureLight*(.26*meadow+.23*leaf)*smoothstep(.07,.3,-h);
    vec3 land=mix(sea,hill,farMask);
    land=mix(land,mix(shade,veil,.17),midMask);
    land=mix(land,shade*(.65+.53*smoothstep(nearLine-.11,nearLine,h)),nearMask);
    land=mix(land,veil,.21*exp(14.*h)*max(farMask,midMask));
    // Limit the foreground to the mapped side of a coast.
    float foot=onLand*(1.-smoothstep(-.48,-.24,h));
    land=mix(land,shade*(.42+.35*fold),foot);
    float coverage=smoothstep(.28,.88,coast.r)*onLand*(1.-smoothstep(.48,.72,-h));
    if(coverage>.001 && h<nearLine+.08){
      land=foothills(land,shade,region.rgb,veil,terrain,bearing,h,nearLine,aa,pixel,
                     side,glow,coverage);
    }
    // The foreground is already in shadow while the high air is still lit.
    land*=mix(vec3(1.),vec3(.34,.40,.58),blueHour*max(foot,max(farMask,max(midMask,nearMask))));
    // Stationary clusters in the valleys. The map informs density, never
    // individual buildings. Wrap the longitude seam at an integer cell.
    float town=city*midMask*(1.-nearMask)*smoothstep(-.11,-.04,h);
    float arc=angle*(2048./6.2831853);
    float row=(h+.012*noise(terrain*2.))*340.;
    vec2 cell=vec2(arc,row);
    vec2 id=floor(cell);
    id.x=mod(id.x,2048.);
    float seed=hash(id);
    vec2 delta=fract(cell)-.5+.45*(vec2(seed,hash(id+6.))-.5);
    float district=noise(terrain*3.5+vec2(2.,4.)*row*.08);
    float density=smoothstep(.32,.85,district+.15*city);
    float road=exp(-abs(row+15.+8.*noise(terrain*1.6)) * 1.7);
    float lamp=smoothstep(.75,.98,seed+.25*road)*exp(-dot(delta,delta)*10.);
    // Below pixel scale, trade individual lights for their area average.
    lamp=mix(lamp,.052+.08*road,smoothstep(.43,1.1,lampSize));
    lamp*=.04+density*density+road;
    vec3 lamps=mix(amber,vec3(.81,.86,1.),smoothstep(.77,.96,hash(id+12.)));
    land+=town*(lamps*lamp*.82+amber*(.002+.022*density*density+.095*road));
    float ground=1.-smoothstep(-aa,aa,h);
    ground*=mix(1.,max(farMask,max(midMask,nearMask)),mapped*onLand);
    // Keep the gap above the lowered crests hazy after dark.
    opacity=mix(opacity,1.,(1.-day)*smoothstep(0.,.02,-h));
    gl_FragColor=vec4(mix(air,land,ground),mix(opacity,1.,ground)*visibility);
    #include <colorspace_fragment>
  }
`;

export function EarthHorizon(props: Omit<Parameters<typeof SiteHorizon>[0], 'observer' | 'rate'>) {
  const { observer, rate } = useAstronomy();
  return <SiteHorizon {...props} observer={observer} rate={rate} />;
}

export function SiteHorizon({
  observer, rate, lift,
  daylight,
  sun,
  moon,
  moonLevel,
}: {
  observer: import('../../astronomy/types').ObserverLocation;
  rate: number;
  lift?: import('../../sceneLayout/skyLift').SkyLift;
  daylight: RefObject<number>;
  sun: RefObject<Group | null>;
  moon: RefObject<Group | null>;
  moonLevel: RefObject<number>;
}) {
  const reduced = useReducedMotion();
  const { settings } = useGraphicsQuality();
  const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const surface = usePlanetTexture('earth', { maxWidth: settings.bodyWidth });
  const lights = useTexturePath(!save && settings.bodyWidth >= 2048 ? earthNightMap.variants[0].path : '');
  const [index, setIndex] = useState<Awaited<ReturnType<typeof loadSkyCoast>>>();
  useEffect(() => {
    let current = true;
    loadSkyCoast()
      .then((map) => {
        if (current) setIndex(map);
      })
      .catch(() => {
        /* keep the illustrative inland fallback until next visit */
      });
    return () => {
      current = false;
    };
  }, []);
  const [relief, setRelief] = useState<Awaited<ReturnType<typeof loadSkyRelief>>>();
  useEffect(() => {
    if (!index || save) return;
    let current = true;
    loadSkyRelief().then(grid => {
      if (current) setRelief(() => grid);
    }).catch(() => { /* Keep the coarse coast and relief layer. */ });
    return () => { current = false; };
  }, [index, save]);
  const texture = useMemo(() => {
    // Inland fallback during loading and when offline.
    const data = new Uint8Array(bearings * 12).fill(255, 0, bearings * 4);
    for (let i = 3; i < bearings * 4; i += 4) data[i] = 161;
    const map = new DataTexture(data, bearings, 3);
    map.wrapS = RepeatWrapping;
    map.minFilter = map.magFilter = LinearFilter;
    map.needsUpdate = true;
    return map;
  }, []);
  const uniforms = useMemo(
    () => ({
      visibility:{value:1},
      shores: { value: texture },
      sun: { value: new Vector3() },
      moon: { value: new Vector3() },
      illumination: { value: 0 },
      drift: { value: 0 },
      day: { value: 0 },
      offset: { value: 0 },
    }),
    [texture],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  const material = useRef<import('three').ShaderMaterial>(null);
  // Keep the sampler and uniform identities stable across observer edits.
  // Three caches the bound uniforms of this already compiled program.
  useEffect(() => {
    if (!index || !material.current) return;
    const map: DataTexture = material.current.uniforms.shores.value;
    map.image.data!.set(
      skyCoast(index, observer, {
        surface: skyBand(surface?.image, observer.latitude, surface?.flipY === false),
        lights: skyBand(lights?.image, observer.latitude, lights?.flipY === false),
      }),
    );
    map.needsUpdate = true;
  }, [index, observer, surface, lights]);
  useEffect(() => {
    if (!relief || !material.current) return;
    const map: DataTexture = material.current.uniforms.shores.value;
    map.image.data!.set(skyline(relief, observer), bearings * 8);
    map.needsUpdate = true;
  }, [relief, observer]);
  useFrame((_, delta) => {
    if (!material.current || !sun.current) return;
    const u = material.current.uniforms;
    u.sun.value.copy(sun.current.position).normalize();
    if (moon.current) u.moon.value.copy(moon.current.position).normalize();
    u.illumination.value = moon.current?.visible ? moonLevel.current : 0;
    if (rate && !reduced) u.drift.value += Math.min(delta, .08) * .55;
    u.visibility.value=Math.max(0,1-(lift?.height??0)*8);
    material.current.visible=u.visibility.value>0;
    u.day.value = daylight.current;
    u.offset.value = observer.latitude * 0.19 + Math.sin((observer.longitude * Math.PI) / 180) * 8;
  });
  return (
    <mesh frustumCulled={false} renderOrder={10}>
      <sphereGeometry args={[180, 48, 24]} />
      <shaderMaterial
        ref={material}
        vertexShader={celestialVertex}
        fragmentShader={fragment}
        uniforms={uniforms}
        side={BackSide}
        transparent
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}
