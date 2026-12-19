import { Vector3, Vector4 } from 'three';

// A plane perpendicular to Titan's -Z heading. One centre in site
// coordinates, shared by both eyes. The wearer can look through it sideways.
export const windowDistance = 1.22;
export const windowRadius = 0.55;
export const openSeconds = 0.94;
export class ShoreWindow {
  readonly centre: Vector3;
  private entering = false;
  progress = 0;
  constructor(eye: Vector3) {
    this.centre = eye.clone().add(new Vector3(0, -0.07, -windowDistance));
  }
  enter(reduced: boolean) {
    this.entering = true;
    if (reduced) this.progress = 1;
  }
  update(out: Vector4, dt: number) {
    if (this.entering) this.progress = advanceOpening(this.progress, dt);
    if (this.progress >= 1) {
      out.w = -1;
      return;
    }
    out.set(this.centre.x, this.centre.y, this.centre.z, smoothOpening(this.progress));
  }
}

export const advanceOpening = (progress: number, dt: number) =>
  Math.min(1, progress + Math.max(0, Math.min(0.064, dt)) / openSeconds);
export const smoothOpening = (t: number) => t * t * (3 - 2 * t);

// Uniform w is negative for ordinary visits. Screen pixels and Titan
// metres have independent scales. Fragment tests run before the expensive
// terrain work, including on the sky, shore and instanced stones.
export const windowFragment = `
uniform vec4 aperture;
bool outsideShore(){
  if(aperture.w < 0.)return false;
  float edge;
  if(aperture.w > 3.){
    // A live destination opens through the outgoing view on screen.
    edge=length(gl_FragCoord.xy-aperture.xy)-aperture.z;
  }else if(aperture.w > 1.){
    // In a headset the opening is a cone around a fixed direction in
    // Titan coordinates. It does not turn when the visitor looks away.
    float d=cos((aperture.w-2.)*3.141593)-dot(normalize(point-cameraPosition),aperture.xyz);
    edge=d/max(.0001,fwidth(d));
  }else{
    vec3 v=point-cameraPosition;
    vec3 offset=aperture.xyz-cameraPosition;
    // Shear each eye's ray into a cone with the same circular footprint
    // on the window plane. Widen its angle past the periphery on entry.
    float distanceToPlane=max(.05,-offset.z);
    vec3 ray=normalize(vec3(v.xy+offset.xy*v.z/distanceToPlane,-v.z));
    float limit=mix(atan(${windowRadius},distanceToPlane),3.141593,aperture.w);
    float gap=ray.z-cos(limit);
    edge=gap/max(.0001,fwidth(gap));
  }
  if(edge<0.)discard;
  if(edge<2.){
    gl_FragColor=vec4(1.,.81,.48,1.);
    return true;
  }
  return false;
}
`;
