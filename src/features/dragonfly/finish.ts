import { skidHeight, partIds } from './parts';
import type { MeshStandardMaterial } from 'three';

// The printable geometry has no paint or UVs. Carry all detail in local
// metres so both eyes see the same folds as the visitor turns the model.
export const finishVertex = `
attribute vec4 _finish;
varying vec4 coating;
varying vec3 localPoint;
void readCoating(){
  coating=_finish/vec4(255.,255.,1.,255.);
  localPoint=position;
}`;

export const finishFragment = `
varying vec4 coating;
varying vec3 localPoint;
uniform float craftFocus;
vec3 identify(vec3 base, float facing){
 if(craftFocus<.5 || craftFocus==${partIds.dragns}.)return base;
 float part=coating.b;
 bool lit=craftFocus==${partIds.antenna}. ? part>2.5 && part<5.5 :
          craftFocus==${partIds.rotors}. ? part>6.5 && part<10.5 :
          part<2.5 && localPoint.y<${skidHeight};
 // Add the guide along silhouettes and retain the material's shadows.
 float rim=pow(1.-clamp(abs(facing),0.,1.),2.);
 float fill=.15+.47*coating.g+.41*rim;
 bool lower=craftFocus==${partIds.rotors}. && localPoint.y<.91;
 vec3 guide=lower?vec3(1.,.53,.105):vec3(.045,.79,1.);
 return lit ? base*vec3(.35,.86,1.)+guide*fill : base*.78;
}
float foilHash(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float foilNoise(vec2 p){
 vec2 b=floor(p),t=fract(p);
 t=t*t*(3.-2.*t);
 return mix(mix(foilHash(b),foilHash(b+vec2(1,0)),t.x),
            mix(foilHash(b+vec2(0,1)),foilHash(b+1.),t.x),t.y);
}
// RGB reflectance and roughness. Part indices follow the assembly order
// in scripts/assets/dragonfly.py. Color and fabrication details are artistic.
vec4 surfaceFinish(inout vec3 n, vec3 eyePoint, vec3 fallback){
 vec3 p=localPoint;
 float part=coating.b;
 if(part<.5) return vec4(fallback,.55);
 float ao=coating.g;
 vec2 uv=vec2(p.x+.57*p.z,p.y-.71*p.z);
 float px=max(length(dFdx(p)),length(dFdy(p)));
 float resolved=1.-smoothstep(.006,.035,px);
 float fine=1.-smoothstep(.002,.011,px);
 float rotor=step(6.5,part)*step(part,10.5);
 // Both coaxial blades share their spar. Follow the four hub axes,
 // leaving the full length of each blade in dark composite.
 vec2 axle=mix(vec2(1.22,-1.),vec2(1.245,.49),step(.5,mod(floor(part+.5),2.)));
 float radial=length(vec2(abs(p.x),p.z)-axle);
 float hub=rotor*(1.-smoothstep(.085,.112,radial));
 float dish=1.-step(.5,abs(part-5.));
 float shell=step(part,2.5);
 float hood=shell*smoothstep(.64,.69,p.z)*smoothstep(.85,.873,p.y);
 float fins=shell*smoothstep(1.15,1.22,-p.z)*smoothstep(1.02,1.13,p.y);
 float foil=shell*(1.-hood)*(1.-fins)*smoothstep(.51,.59,p.y);
 float seam=min(abs(p.z-.69),min(abs(p.z+.97),abs(p.z+.025)));
 float trim=(1.-smoothstep(.012,.021+px,abs(p.y-.86)))*shell*step(.66,p.z)*resolved;
 float tape=(1.-smoothstep(.009,.018+px,seam))*shell*resolved;
 float wrinkle=foilNoise(uv*vec2(16.,9.)+foilNoise(uv*6.)*.7)-.5;
 float grain=foilNoise(uv*69.)-.5;
 float crease=abs(wrinkle+.29*grain*fine);
 // Surface gradient from a scalar relief field. Fade before creases
 // become smaller than a pixel; no vertex displacement or texture crawl.
 float relief=foil*(.007*crease*resolved+.0016*grain*fine)
              +hood*.00032*grain*fine;
 vec3 dx=dFdx(eyePoint),dy=dFdy(eyePoint);
 vec3 a=cross(dy,n),b=cross(n,dx);
 float det=dot(dx,a);
 // Convert relief metres to eye-space units when the miniature is scaled.
 float units=length(dx)/max(1.e-7,length(dFdx(p)));
 vec3 grad=units*(a*dFdx(relief)+b*dFdy(relief));
 n=normalize(n-clamp(grad*sign(det)/max(abs(det),1.e-10),-.32,.32));
 vec3 paint=vec3(.29,.286,.27);
 paint=mix(paint,vec3(.54,.411,.239)*(.68+.96*crease*resolved+.32*grain*fine),foil);
 paint=mix(paint,vec3(.85,.84,.795)*(.98+.052*wrinkle*resolved),max(hood,dish));
 paint=mix(paint,vec3(.69,.52,.25),fins);
 paint=mix(paint,vec3(.038,.048,.063),rotor);
 paint=mix(paint,vec3(.34,.33,.29),hub);
 paint*=1.-.68*max(tape,trim);
 paint*=1.-.61*shell*(1.-smoothstep(.045,.071,p.y));
 paint*=1.-.46*step(10.5,part);
 float rough=.39+.27*hood+.22*dish-.14*foil+.18*rotor-.29*hub;
 return vec4(paint*ao,rough);
}`;

// Three's standard lights follow the room model as it is handled. Never
// apply the parked vehicle's directional occlusion to the movable miniature.
export function roomFinish(
  focus: { value: number },
  shader: Parameters<MeshStandardMaterial['onBeforeCompile']>[0],
) {
  shader.uniforms.craftFocus = focus;
  shader.vertexShader =
    finishVertex +
    '\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nreadCoating();');
  shader.fragmentShader =
    finishFragment +
    '\n' +
    shader.fragmentShader
      .replace(
        '#include <normal_fragment_maps>',
        `
    #include <normal_fragment_maps>
    vec4 paint=surfaceFinish(normal,-vViewPosition,diffuseColor.rgb);
    diffuseColor.rgb=paint.rgb;
    roughnessFactor=paint.a;
  `,
      )
      .replace(
        '#include <opaque_fragment>',
        'outgoingLight=identify(outgoingLight,dot(normal,normalize(vViewPosition)));\n#include <opaque_fragment>',
      );
}
