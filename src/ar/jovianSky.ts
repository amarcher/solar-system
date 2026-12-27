import { MathUtils, Vector3, Vector4 } from 'three';
import { getMoonById } from '../data/moons';
import { getPlanetById } from '../data/planets';
import { galileans as ids } from '../features/pilot/galileanSky';
import { JupiterMoonrise, jovianDaySeconds as day } from '../features/pilot/jupiterMoonrise';
import { beats } from '../features/pilot/resonance';

const radius = 71492;
const spin = getPlanetById('jupiter')!.rotationPeriod;
// The rotating sky measures longitude east of the prime meridian.
const alignment = { east: { io: 66, europa: 53, ganymede: 136.5, callisto: 40 }, noon: .91 };

const ioPeriod = getMoonById('io')!.orbitalPeriod;
// Illustrative equatorial orbits in the rotating cloud frame (+Y north).
// Inner longitudes obey Io - 3 Europa + 2 Ganymede = 180° throughout.
// Use mean distances, not the compressed Explore orbits.
const bodies = ids.map((id) => {
  const moon = getMoonById(id)!;
  const period = id === 'callisto' ? moon.orbitalPeriod : (ioPeriod * 4) / beats[id].turns;
  return {
    name: moon.name,
    distance: moon.distanceFromPlanet / radius,
    size: (14 * moon.diameter) / (2 * radius),
    phase: MathUtils.degToRad(alignment.east[id]),
    rate: (2 * Math.PI * (spin / (24 * period) - 1)) / day,
  };
});

export class JovianSky {
  private readonly clock = { turn: 0 };
  readonly orbit = new JupiterMoonrise(this.clock, alignment);
  readonly discs = bodies.map(() => new Vector4());
  readonly sunlight = new Vector4();
  readonly longitudes = new Vector4();
  private readonly direction = new Vector3();

  update(eye: Vector3, sun: Vector3, seconds: number) {
    // Hold Jupiter's solar longitude over the short staged visit.
    this.clock.turn = (2 * Math.PI * seconds) / day;
    const noon = -alignment.noon - this.clock.turn;
    sun.set(Math.sin(noon), 0, Math.cos(noon));
    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i];
      const theta = body.phase + body.rate * seconds;
      const p = this.direction.set(Math.sin(theta), 0, Math.cos(theta)).multiplyScalar(body.distance);
      const along = p.dot(sun);
      const shade = along < 0 ? MathUtils.smoothstep(p.lengthSq() - along * along, 0.85, 1.15) : 1;
      p.sub(eye);
      const size = body.size / p.length();
      p.normalize();
      this.discs[i].set(p.x, p.y, p.z, size);
      this.sunlight.setComponent(i, shade);
      this.longitudes.setComponent(i, theta);
    }
  }

  // The disks are at optical infinity. Use angular distances so a hand
  // away from the face and the two eyes agree. Prefer the near moon when
  // silhouettes overlap, then the closest edge in the small aiming margin.
  pick(eye: Vector3, ray: Vector3) {
    let best = -1;
    let gap = MathUtils.degToRad(1.2);
    for (let i = 0; i < this.discs.length; i++) {
      const d = this.discs[i];
      if (d.w <= 0 || this.sunlight.getComponent(i) <= 0) continue;
      if (eye.x * d.x + eye.y * d.y + eye.z * d.z < 0.035) continue;
      const edge = Math.hypot(ray.x - d.x, ray.y - d.y, ray.z - d.z) - d.w;
      if (edge <= 0) return i;
      if (edge < gap) {
        best = i;
        gap = edge;
      }
    }
    return best;
  }

  reading(eye: Vector3, forward: Vector3, target?: string) {
    const up = eye.clone().normalize();
    const right = forward.clone().cross(up).normalize();
    const ahead = up.clone().cross(right);
    const notes: string[] = [];
    this.discs.forEach((d, i) => {
      if (target && ids[i] !== target) return;
      const dir = new Vector3(d.x, d.y, d.z);
      const altitude = MathUtils.radToDeg(Math.asin(MathUtils.clamp(dir.dot(up), -1, 1)));
      if (altitude < 0 || !this.sunlight.getComponent(i)) {
        if (target)
          notes.push(bodies[i].name + (altitude < 0 ? ' is below the horizon' : ' is in Jupiter’s shadow'));
        return;
      }
      const turn = Math.round(MathUtils.radToDeg(Math.atan2(dir.dot(right), dir.dot(ahead))));
      const bearing = !right.lengthSq()
        ? ''
        : Math.abs(turn) < 6
          ? ' ahead'
          : ' ' + Math.abs(turn) + '° ' + (turn < 0 ? 'left' : 'right');
      notes.push(bodies[i].name + ' ' + Math.round(altitude) + '° up' + bearing);
    });
    return (
      'Current moon directions relative to your heading — ' +
      (notes.join(', ') || 'none of the four in sunlight') +
      '. Cloud banks can hide them. This is a staged sky, with disks enlarged 14 times and a Jupiter day in eight minutes. Io, Europa and Ganymede orbit 4, 2 and 1 times together. Callisto is outside that rhythm.'
    );
  }
}

// Shade at eye resolution, after the reduced-resolution weather pass.
// Cloud transmittance masks the moons without drawing them over the deck.
export const moonSky = `
uniform vec4 discs[4],sunlight,longitudes;
uniform int aimedMoon;
uniform sampler2D ioMap, europaMap, ganymedeMap, callistoMap;
uniform vec3 sun,eye;
uniform mat3 skyFrame;
uniform mat4 localEye,inverseLens;
vec3 moon(vec3 sky,vec3 ray,float pixel,vec4 disc,float light,float longitude,sampler2D tex,vec3 base,float clear){
  if(disc.w<=0.)return sky;
  vec3 diff=ray-disc.xyz;
  float d=length(diff);
  if(d>disc.w+pixel)return sky;
  vec3 axis=normalize(cross(vec3(0.,1.,0.),disc.xyz));
  vec3 north=cross(disc.xyz,axis);
  vec2 uv=vec2(dot(diff,axis),dot(diff,north))/disc.w;
  vec3 n=axis*uv.x+north*uv.y-disc.xyz*sqrt(max(0.,1.-dot(uv,uv)));
  // Keep zero longitude facing Jupiter as the observer flies.
  vec3 toward=vec3(-sin(longitude),0.,-cos(longitude));
  vec2 st=vec2(fract(.5+atan(dot(n,cross(vec3(0.,1.,0.),toward)),dot(n,toward))*.159155),.5+asin(clamp(n.y,-1.,1.))*.31831);
  vec3 albedo=textureLod(tex,st,2.).rgb;
  if(dot(albedo,albedo)<.00001)albedo=base;
  float lit=max(0.,dot(n,sun));
  vec3 surface=albedo*(.035+light*(.055+2.2*sqrt(lit)));
  float coverage=1.-smoothstep(disc.w-.5*pixel,disc.w+.5*pixel,d);
  return mix(sky,sky*.24+surface,coverage*clear*smoothstep(0.,.19,dot(eye,ray)));
}
vec3 paintMoons(vec3 sky,vec2 screen,float clear){
  vec4 view=inverseLens*vec4(screen*2.-1.,0.,1.);
  vec3 ray=normalize(skyFrame*mat3(localEye)*view.xyz);
  float pixel=length(fwidth(ray));
  if(clear<.001 || dot(eye,ray)<0.)return sky;
  sky=moon(sky,ray,pixel,discs[3],sunlight[3],longitudes[3],callistoMap,vec3(.23,.18,.15),clear);
  sky=moon(sky,ray,pixel,discs[2],sunlight[2],longitudes[2],ganymedeMap,vec3(.34,.29,.24),clear);
  sky=moon(sky,ray,pixel,discs[1],sunlight[1],longitudes[1],europaMap,vec3(.75,.72,.63),clear);
  sky=moon(sky,ray,pixel,discs[0],sunlight[0],longitudes[0],ioMap,vec3(.74,.52,.16),clear);
  if(aimedMoon>=0){
    vec4 target=discs[aimedMoon];
    float edge=abs(length(ray-target.xyz)-target.w-.014);
    sky=mix(sky,vec3(1.,.72,.28),clear*(1.-smoothstep(.001,.001+pixel,edge)));
  }
  return sky;
}`;
