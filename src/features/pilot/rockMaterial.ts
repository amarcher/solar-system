import type { RockyWorld } from './rockyWorld';

// The regional mesh owns silhouette and clearance. These smaller features
// only change reflected light. Body coordinates span tile and map seams.
const patterns = {
  mercury: `
    // Project nearby impact centers onto the tangent plane. Use the nearest rim
    // rather than accumulating shadows where two bowls overlap.
    vec3 cell=floor(p), offset=fract(p);
    float r=2.;
    vec3 up=normalize(p);
    vec3 radial=vec3(0.);
    for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) for(int k=-1;k<=1;k++){
      vec3 neighbor=vec3(float(i),float(j),float(k));
      float key=dot(mod(cell+neighbor,127.),vec3(1.,157.,313.));
      vec4 h=frostHash(key+vec4(0.,31.,67.,103.));
      vec3 center=neighbor+.13+.74*h.xyz;
      float size=.12+.32*h.w*h.w;
      vec3 delta=offset-center;
      float depth=dot(delta,up);
      if(abs(depth)>.29)continue;
      vec3 v=(delta-depth*up)/size;
      float dist=length(v)+.48*smoothstep(.17,.29,abs(depth));
      if(dist<r){
        radial=v/(max(.001,dist)*size);
        r=dist;
      }
    }
    r+=.078*chips+.10*fold;
    float rim=exp(-24.*(r-1.)*(r-1.));
    float bowl=1.-smoothstep(.24,1.,r);
    float f=clamp((r-.24)/.76,0.,1.);
    slope=radial*(-.014*48.*(r-1.)*rim+.057*6.*f*(1.-f)/.76);
    pigment*=1.+.27*rim-.35*bowl+.28*chips;
  `,
  venus: `
    vec3 axis=p*2.15+vec3(fold,fold*.65,-fold)*3.9+.36*chips;
    vec3 joint=sin(axis);
    vec3 seam=abs(joint);
    float gap=min(seam.x,min(seam.y,seam.z));
    float crack=1.-smoothstep(.01,.135,gap);
    float ledge=smoothstep(.03,.52,gap);
    vec3 weight=exp(-14.*(seam-gap));
    slope=.24*weight*cos(axis)*sign(joint)*smoothstep(0.,.1,gap)*(1.-ledge);
    crack*=smoothstep(-.48,.23,fold+.28*chips);
    pigment*=mix(vec3(.48,.4,.32),vec3(1.13,1.07,.97),1.-crack)*(.81+.27*ledge+.42*chips);
  `,
  mars: `
    // Drifts collect in patches with a steep lee face.
    // Keep wind ripples on gentle ground. Use height to trace eroded
    // beds across steeper faces rather than painting dunes up the wall.
    vec3 upView=mat3(viewMatrix)*normalize(localPoint-localParent.xyz);
    float cliff=1.-smoothstep(.93,.995,dot(normal,upView));
    float level=(length(patchPoint)/max(localParent.w,.0001)-1.)*38000.+fold*1.4+.24*chips;
    float beds=crystals(vec3(level*.35,fold,2.))+crystals(vec3(level*.92,fold,7.))*.38;
    float ledges=(1.-smoothstep(.14,.8,fwidth(level)))*cliff;
    pigment*=mix(vec3(1.),vec3(.68,.60,.54),cliff)*(1.+.57*ledges*beds);
    float sand=(1.-cliff)*(.14+.58*smoothstep(-.36,.21,fold+.2*chips));
    vec3 wind=vec3(8.7,6.7,2.9);
    float phase=dot(p,wind)+14.*fold+6.*crystals(p*1.34)+1.7*chips;
    float dune=sin(phase+.62*sin(phase));
    // Dust and talus at tens of metres, fading before they alias.
    float resolved=1.-smoothstep(.003,.014,footprint);
    float fleck=crystals(p*24.)+.46*crystals(p*57.);
    pigment*=1.+resolved*(.34*fleck+.19*crystals(p*13.+fold));
    slope=wind*sand*.018*cos(phase+.62*sin(phase))*(1.+.62*cos(phase));
    pigment*=mix(vec3(.60,.50,.46),vec3(1.24,1.35,1.36),sand)*(.93+.33*sand*dune+.29*chips);
  `,
};

export function rockMaterial(id: RockyWorld) {
  return `{
    vec3 p=normalize(patchPoint)*${id === 'mercury' ? 820 : 1240}.0;
    float footprint=length(fwidth(p));
    float visibleDetail=1.-smoothstep(.033,.14,footprint);
    float fold=crystals(p*.27)+.42*crystals(p*.51);
    float chips=crystals(p*3.1)+.45*crystals(p*7.8);
    vec3 slope=vec3(0.);
    vec3 pigment=vec3(1.);
    ${patterns[id]}
    // Convert the slope in screen space into the view-space normal
    // Three uses for the Sun and indirect light. Suppress subpixel ridges.
    vec3 dx=-dFdx(vViewPosition), dy=-dFdy(vViewPosition);
    vec3 a=cross(dy,normal), b=cross(normal,dx);
    float det=dot(dx,a);
    float unit=length(patchPoint)/length(p);
    vec3 gradient=(dot(slope,dFdx(p))*a+dot(slope,dFdy(p))*b)*unit*sign(det)/max(abs(det),1.e-18);
    normal=normalize(normal-visibleDetail*gradient/max(1.,length(gradient)*1.3));
    diffuseColor.rgb*=mix(vec3(1.),pigment,visibleDetail);
  }`;
}
