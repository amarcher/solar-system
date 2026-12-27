import { projectedStroke } from '../../sceneLayout/orbitRibbon';
import { useLayoutEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { Color, Vector2, Vector3, Vector4 } from 'three';
import { getMoonById } from '../../data/moons';
import { getMoonPosition, getPlanetPosition } from '../../utils/planetPositions';
import { moonVisualRadius } from '../../utils/moonFraming';
import { beats, type ResonantMoon } from './resonance';

const subjects = (Object.keys(beats) as ResonantMoon[]).map((id) => ({
  id,
  radius: moonVisualRadius(getMoonById(id)!.diameter) * (1 + beats[id].bulge),
}));

// A foreground track or alignment can otherwise look painted onto a moon.
// Mask against each eye's sightline, including space for the largest bulge.
export function resonanceGuides() {
  const jupiter = new Vector4();
  const disks = subjects.map(() => new Vector4());
  return {
    // Endpoints in Jupiter's local frame, updated with the drawn ovals.
    encounters: {
      io: [new Vector3(), new Vector3()],
      europa: [new Vector3(), new Vector3()],
    },
    records: [new Vector4(0,0,0,0), new Vector4(0,0,0,0)],
    disks,
    preview: { value: -1 },
    jupiter,
    reveal: { value: 1 },
    fade(amount: number, preview = -1) {
      this.preview.value = preview;
      this.reveal.value = amount;
    },
    update(radius: number) {
      const planet = getPlanetPosition('jupiter');
      if (planet) jupiter.set(planet.x, planet.y, planet.z, radius);
      else jupiter.w = 0;
      subjects.forEach(({ id, radius }, i) => {
        const p = getMoonPosition(id);
        if (p) disks[i].set(p.x, p.y, p.z, radius);
        else disks[i].w = 0;
      });
    },
  };
}
export type Guides = ReturnType<typeof resonanceGuides>;
export function useGuideInk(guides: Guides, id: ResonantMoon | 'link' | 'split', strength: number) {
  const size = useThree(state => state.size);
  const gl = useThree(state => state.gl);
  // Three retains the first uniform bindings. Resize in place so a
  // resolution change cannot strand animation updates on a new object.
  const viewport = useMemo(() => new Vector2(), []);
  useLayoutEffect(() => {
    viewport.set(size.width, size.height);
  }, [viewport, size.width, size.height]);
  return useMemo(() => ({
    reveal: guides.reveal,
    preview: guides.preview,
    disks: { value: guides.disks },
    jupiter: { value: guides.jupiter },
    tint: { value: new Color(id === 'split' ? '#c7e4ff' : id === 'link' ? '#ffcc7a' : beats[id].color) },
    strength: { value: strength },
    viewport: { value: viewport },
    stereo: { value: gl.xr.isPresenting },
  }), [guides, id, strength, viewport, gl]);
}

export const guideVertex = `
${projectedStroke}
#ifdef TRACK
attribute float side;
#ifdef ORIGINAL
varying vec2 radial;
#endif
#endif
varying vec3 point;
varying float across;
#ifdef SPLIT
varying float alongLine;
uniform float repeats;
#endif
#ifdef RECORD
varying float recordUV;
uniform float count;
#endif
#ifdef SWEEP
varying float progress;
uniform float preview;
#endif
void main(){
  #ifdef LINK
    vec4 world=modelMatrix*vec4(0.,position.y,0.,1.);
  #else
    vec4 world=modelMatrix*vec4(position,1.);
  #endif
  point=world.xyz;
  across=0.;
  #ifdef SWEEP
    progress=uv.x;
    across=uv.y*2.-1.;
  #endif
  #ifdef TRACK
    across=side;
    #ifdef ORIGINAL
      radial=position.xz;
    #endif
  #endif
  #ifdef LINK
    across=uv.x*2.-1.;
    #ifdef SPLIT
      alongLine=uv.y*repeats;
    #endif
  #endif
  vec4 center=projectionMatrix*viewMatrix*world;
  #ifdef RECORD
    recordUV=uv.y;
    gl_Position=widenStroke(center,11.*across);
  #elif defined(TRACK)
    gl_Position=widenStroke(center,1.8*across);
  #elif defined(SWEEP)
    gl_Position=widenStroke(center,(preview<0.?4.8:9.)*across);
  #else
    gl_Position=widenStroke(center,3.2*across);
  #endif
  // Keep the disk masks on the widened pixels, including at the limb.
  vec2 shift=(gl_Position.xy-center.xy)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
  point+=vec3(shift,0.)*mat3(viewMatrix);
}`;
export const guideFragment = `
varying vec3 point;
varying float across;
#ifdef SPLIT
varying float alongLine;
uniform float repeats;
#endif
#ifdef ORIGINAL
varying vec2 radial;
#endif
uniform vec3 tint;
uniform float strength;
#ifdef RECORD
varying float recordUV;
uniform float count;
#endif
#ifdef SWEEP
varying float progress;
uniform float preview;
#endif
uniform float reveal;
uniform vec4 disks[3];
#ifdef LINK
uniform vec4 jupiter;
#endif
void main(){
  vec3 ray=normalize(point-cameraPosition);
  float fade=strength*reveal;
  for(int i=0;i<3;i++){
    vec3 offset=disks[i].xyz-cameraPosition;
    float depth=dot(offset,ray);
    if(depth<=0. || disks[i].w<=0.)continue;
    float radius=length(offset-depth*ray)/disks[i].w;
    fade*=smoothstep(1.,1.22,radius);
  }
  #ifdef LINK
    // Even a link physically in front of the cloud deck should end at
    // the limb. Test the entire sightline separately for each eye.
    vec3 planet=jupiter.xyz-cameraPosition;
    float along=dot(planet,ray);
    if(along>0. && jupiter.w>0.){
      float limb=length(planet-along*ray)/jupiter.w;
      fade*=smoothstep(1.003,1.035,limb);
    }
    float d=across*across;
    #ifdef RECORD
      // Derivatives keep the diamonds legible on foreshortened tracks.
      // Fade out when the projected gap no longer has room for them.
      float span=1./max(.0001,length(vec2(dFdx(recordUV),dFdy(recordUV))));
      float size=(7./11.)/max(.0001,length(vec2(dFdx(across),dFdy(across))));
      float x=(recordUV-.5)*span/size;
      float y=abs(across)*(11./7.);
      float diamond=abs(x)+abs(y-.79*(count-1.));
      float mark=1.-smoothstep(.52,.76,diamond);
      float thread=.54*exp(-55.*y*y)*smoothstep(.24,.43,abs(x));
      float ends=smoothstep(0.,.18,min(recordUV,1.-recordUV));
      fade*=max(mark,thread*ends)*smoothstep(1.6,3.3,span/size);
    #else
      fade*=.24*exp(-4.*d)+.76*exp(-15.*d);
      #ifdef SPLIT
        // Anchor dashes in the scene so the two eyes see the same gaps.
        float dash=abs(fract(alongLine)-.5);
        float edge=min(.19,fwidth(dash));
        fade*=1.-smoothstep(.30-edge,.31+edge,dash);
      #endif
    #endif
  #endif
  #ifdef TRACK
    #ifdef ORIGINAL
      // Angle in the orbit plane fixes each gap in space. Estimate the
      // angular footprint without differentiating across atan's seam.
      vec2 n=normalize(radial);
      float cycles=384./6.28318530718;
      float width=cycles*length(fwidth(n));
      float dash=abs(fract(atan(n.y,n.x)*cycles)-.5);
      float edge=clamp(width*.6,.012,.24);
      float mask=1.-smoothstep(.27-edge,.27+edge,dash);
      fade*=mix(mask,.54,smoothstep(.16,.5,width))*exp(-3.4*across*across);
    #else
      fade*=exp(-6.2*across*across);
    #endif
  #endif
  #ifdef SWEEP
    float dotInk=0., bead=0.;
    float edge=across*across;
    if(preview>=0.){
      float along=(progress-preview)/max(.00001,length(vec2(dFdx(progress),dFdy(progress))));
      float r=length(vec2(along,9.*across));
      dotInk=1.-smoothstep(3.,4.5,r);
      bead=dotInk+.6*exp(-.04*r*r);
      edge*=(9./4.8)*(9./4.8);
    }
    float band=.64*exp(-12.*edge)+.36*exp(-3.5*edge);
    fade*=max(bead,band*(.44+.56*progress)*smoothstep(0.,.045,progress));
    gl_FragColor=vec4(mix(tint,vec3(1.),dotInk*.85),min(fade,1.));
  #else
    gl_FragColor=vec4(tint,fade);
  #endif
  #include <colorspace_fragment>
}`;
