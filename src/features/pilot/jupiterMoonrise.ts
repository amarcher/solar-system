import { MathUtils, Vector3, type Quaternion } from 'three';
import { moonOrbitShape } from '../../astronomy/moonOrbitShape';
import { getMoonById, getMoonsByPlanet } from '../../data/moons';
import { getPlanetById } from '../../data/planets';
import { MoonReading } from './moonReading';
import { beats, cycleSeconds, laplace } from './resonance';
import { galilean, galileans, skyNames, type Companion } from './galileanSky';
import { SkyFrame } from './skyFrame';

const planet = getPlanetById('jupiter')!;
const ioDays = getMoonById('io')!.orbitalPeriod;
const year = planet.rotationPeriod / (24 * planet.orbitalPeriod);
const pole = new Vector3(0, 0, 1);

// Mean longitudes relative to the observer on Explore's compressed tracks.
// The three inner moons satisfy Io - 3 Europa + 2 Ganymede = 180 degrees.
export const jovianDaySeconds = 480;
const east = { io: 44, europa: 34, ganymede: 119, callisto: 12 };
const tracks = getMoonsByPlanet('jupiter').map((moon) => {
  const { id } = moon;
  const elements = moonOrbitShape(moon);
  const days = !galilean(id) || id === 'callisto' ? moon.orbitalPeriod : (ioDays * 4) / beats[id].turns;
  return { id, elements, rate: planet.rotationPeriod / (24 * days) };
});

// Only the illustrated cloud flight owns this clock. Use the existing
// Explore meshes, orbital planes, shadow casters and picking geometry.
export class JupiterMoonrise extends SkyFrame {
  private readonly clock: { start?: number; turn: number };
  private readonly alignment: { east: Record<Companion, number>; noon: number };
  constructor(clock: { start?: number; turn: number }, alignment = { east, noon: MathUtils.degToRad(65) }) {
    super();
    this.clock = clock;
    this.alignment = alignment;
  }
  private phases = new Map<string, number>();
  private up = new Vector3();
  private right = new Vector3();
  private ahead = new Vector3();
  private rays = galileans.map(() => new Vector3());

  observe(
    eye: Vector3,
    up: Vector3,
    view: Quaternion,
    position: (id: Companion) => Vector3 | null | undefined,
  ) {
    this.up.copy(up);
    this.right.set(1, 0, 0).applyQuaternion(view);
    this.ahead.crossVectors(up, this.right).normalize();
    galileans.forEach((id, i) => {
      const center = position(id);
      if (center) this.rays[i].subVectors(center, eye).normalize();
      else this.rays[i].setScalar(0);
    });
  }

  // Removing the common spin and sky orientation leaves the phase of
  // the circular 4:2:1 model. Europa gains one lap on Ganymede per cycle.
  comparisonTime() {
    const { europa, ganymede } = this.alignment.east;
    const start = MathUtils.degToRad(europa - ganymede) - beats.europa.offset;
    const rate = planet.rotationPeriod / (24 * ioDays * beats.io.turns);
    return MathUtils.euclideanModulo((start + rate * this.clock.turn) * cycleSeconds / (2 * Math.PI), cycleSeconds);
  }

  gravityReading(question: string, focus?: string) {
    const time = this.comparisonTime();
    const sample = new MoonReading();
    for (const id of ['io', 'europa', 'ganymede'] as const) {
      const angle = laplace(id, time);
      sample.record(id, Math.cos(angle), -Math.sin(angle), 0, time);
    }
    const result = sample.answer(question, focus, time, 'paused', '', 'moonrise');
    if (result) return 'In this model of Io, Europa and Ganymede, we use their mean orbits. ' + result;
  }

  reading(text: string) {
    const named = text.match(/^where is (io|europa|ganymede|callisto)$/)?.[1];
    if (
      !named &&
      !/^(?:which|what) moons (?:are (?:up|visible|above the horizon)|can (?:i|we) see)$/.test(text)
    )
      return;
    if (!this.up.lengthSq()) return 'Wait for the cloud view to settle.';
    const notes: string[] = [];
    galileans.forEach((id, i) => {
      if (named && id !== named) return;
      const ray = this.rays[i];
      if (!ray.lengthSq()) return;
      const altitude = Math.asin(MathUtils.clamp(ray.dot(this.up), -1, 1));
      if (altitude < 0) {
        if (named) notes.push(skyNames[id] + ' is below the horizon');
        return;
      }
      const turn = Math.round(MathUtils.radToDeg(Math.atan2(ray.dot(this.right), ray.dot(this.ahead))));
      const direction = Math.abs(turn) < 6 ? 'ahead' : Math.abs(turn) + '° ' + (turn < 0 ? 'left' : 'right');
      notes.push(skyNames[id] + ' ' + Math.round(MathUtils.radToDeg(altitude)) + '° up ' + direction);
    });
    return (
      'At Jupiter’s cloud tops when you asked, ' +
      (notes.join(', ') || 'no large moon above the horizon') +
      '. Clouds can block the view. The sky is staged with enlarged moons on compressed tracks.'
    );
  }

  advance(delta: number) {
    this.clock.turn += (Math.min(delta, 0.1) * 2 * Math.PI) / jovianDaySeconds;
  }

  override angle(key: string, current: number) {
    if (key === 'jupiter') {
      this.clock.start ??= current;
      if (!this.phases.size) {
        const longitude = Math.PI - this.clock.start + this.alignment.noon;
        this.phases.set('jupiter-spin', longitude);
        for (const { id, elements } of tracks) {
          // The smaller moons have no staged alignment. Keep their catalog
          // starting anomalies and remove Explore's minimum speed here too.
          if (!galilean(id)) {
            this.phases.set(id, elements.mean);
            continue;
          }
          // Convert equatorial longitude into each moon's own orbital frame.
          const a = longitude + MathUtils.degToRad(this.alignment.east[id]);
          const local = new Vector3(Math.cos(a), 0, -Math.sin(a))
            .applyAxisAngle(pole, MathUtils.degToRad(planet.axialTilt))
            .applyQuaternion(elements.frame.clone().invert());
          this.phases.set(id, Math.atan2(-local.z, local.x) - elements.periapsis);
        }
      }
      current = this.clock.start - year * this.clock.turn;
    }
    const phase = this.phases.get(key);
    if (phase !== undefined)
      current = phase + this.clock.turn * (tracks.find((t) => t.id === key)?.rate ?? 1);
    return super.angle(key, current);
  }
}
