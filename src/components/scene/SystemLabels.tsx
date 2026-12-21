import { DiameterDisplay, readDiameterLink } from '../../voice/diameterPair';
import { DiameterView } from './DiameterView';
import { ringAnswer } from './ringShadow';
import { planetRingOuterMultiplier } from '../../utils/planetExtent';
import { exploreGlobeScale, overviewRadii } from '../../sceneLayout/systemFraming';
import { createOrbitGuide, orbitDuration, type PointOrbit } from '../../voice/orbitGuide';
import { useSyncExternalStore, useLayoutEffect, useImperativeHandle, type RefObject, useMemo, useState, useRef, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import type { Planet } from '../../types/celestialBody';
import { getMoonsByPlanet } from '../../data/moons';
import { moonVisualRadius } from '../../utils/moonFraming';
import { getMoonPosition, getPlanetPosition } from '../../utils/planetPositions';

import { MoonSizing, GlobeChart, GlobeSizing, LabelLayout, defaults, labelPositions, sameLayout } from './labelLayout';

/** How often the collision pass runs, in ms. */
const LABEL_PASS_INTERVAL_MS = 100;

/**
 * Screen-space label collision pass. Inner planets cluster around the Sun at
 * system zoom (and Saturn/Neptune genuinely conjunct in 2026), piling labels
 * on top of each other. Larger bodies win; hidden labels come back as soon as
 * the camera gives them room.
 */
export function SystemLabels({
  orbitGuide, onPlanetClick, onMoonClick,
  planets,
  explore,
  overview,
  parent,
  enabled,
  children,
}: {
  orbitGuide?: RefObject<PointOrbit | null>;
  onPlanetClick: (id: string) => void;
  onMoonClick: (parent: string, id: string) => void;
  planets: Planet[];
  explore: boolean;
  overview: boolean;
  parent?: Planet;
  enabled: boolean;
  children: ReactNode;
}) {
  const { camera, size, scene } = useThree();
  const [diameters] = useState(() => new DiameterDisplay());
  const pair = useSyncExternalStore(diameters.subscribe, diameters.snapshot);
  useLayoutEffect(() => {
    const linked = overview && readDiameterLink(location.pathname + location.search);
    if (linked) diameters.show(linked);
    else diameters.close();
    return diameters.subscribe(() => {
      if (!linked) return;
      const url = new URL(location.href);
      const active = diameters.snapshot();
      if (active) url.searchParams.set('diameters', active.a.id+','+active.b.id);
      else url.searchParams.delete('diameters');
      if (active?.spaced) url.searchParams.set('spacing','orbit');
      else url.searchParams.delete('spacing');
      history.replaceState(history.state, '', url);
    });
  }, [diameters, overview, parent, explore]);
  const [layout, setLayout] = useState(defaults);
  const [sizing] = useState(() => new GlobeChart());
  // Avoid spoken directions that become stale during a fly-in or fast playback.
  const samples = useRef(new Map<string, { x:number; y:number; time:number; steady:boolean }>());
  useImperativeHandle(orbitGuide, () => {
    if (!overview && !parent) return () => undefined;
    const guide = createOrbitGuide(parent?.id, (id, second) => {
      const body = sizing.get(id);
      if (!body) return 'The body is outside this view. No highlight confirmed.';
      sizing.highlight(id, orbitDuration, second);
      const primary = parent && sizing.get(parent.id);
      const x = body.x ?? .5, y = body.y ?? .5;
      const dx = x - (primary?.x ?? .5), dy = y - (primary?.y ?? .5);
      const relative = [Math.abs(dy) > .03 && (dy < 0 ? 'above' : 'below'),
        Math.abs(dx) > .03 && (dx < 0 ? 'to the left of' : 'to the right of')].filter(Boolean).join(' and ');
      const stable = samples.current.get(id)?.steady && (!parent || samples.current.get(parent.id)?.steady);
      const where = !stable ? 'The view may be changing. Refer to the small gold ring when visible, without giving a fixed direction.'
        : body.blocked ? 'Its center is behind the planet.'
        : x < 0 || x > 1 || y < 0 || y > 1 ? 'The body is off screen.'
        : 'Look for the small gold ring ' + (relative || 'near') + ' ' +
          (primary ? parent.name : 'the center of the screen') + '.';
      return 'Tracing its orbit in gold for a few seconds. ' + where +
        (explore ? ' Explore motion is illustrative.' : ' The Orrery uses the simulation date.');
    }, () => {
      const id = sizing.pointer.read();
      if (Array.isArray(id)) return;
      const disc = id && sizing.get(id);
      return disc && !disc.blocked ? id : undefined;
    }, diameters);
    return (message, session, inquire) => ringAnswer(message,parent?.id,scene) ?? guide(message,session,inquire);
  }, [overview, parent, sizing, explore, scene, diameters]);
  const lastRun = useRef(0);
  const bodies = useMemo(
    () =>
      parent
        ? [
            parent,
            ...getMoonsByPlanet(parent.id)
              .sort((a, b) => b.diameter - a.diameter)
              .map((moon) => ({
                id: moon.id,
                name: moon.name,
                visualRadius: moonVisualRadius(moon.diameter, moon.id, explore ? 'artistic' : 'orrery'),
              })),
          ]
        : [
            ...[...planets].sort((a, b) => b.visualRadius - a.visualRadius),
            { id: 'sun', name: 'Sun', visualRadius: 2.16 },
          ],
    [planets, parent, explore],
  );
  const projected = useRef(new Vector3());

  useFrame(() => {
    if (!enabled && !overview && !parent) return;
    // Frame-loop mode changes reset the R3F clock. Keep label timing monotonic.
    const nowMs = performance.now();
    sizing.clear();

    // Reserve the silhouettes first to keep buttons clear of
    // neighbouring planets. Compare label rectangles, not planet centres.

    const focal = (size.height * camera.projectionMatrix.elements[5]) / 2;
    const distance = camera.position.length();
    const discs = bodies.flatMap(({ id, name, visualRadius }) => {
      const pos = parent && id !== parent.id ? getMoonPosition(id) : getPlanetPosition(id);
      if (!pos && id !== 'sun') return [];
      const v = projected.current
        .set(pos?.x ?? 0, pos?.y ?? 0, pos?.z ?? 0)
        .applyMatrix4(camera.matrixWorldInverse);
      if (v.z >= 0) return [];
      const depth = -v.z;
      const scale = explore && !parent ? exploreGlobeScale(distance, id === 'sun') : 1;
      const radius = (visualRadius * focal * scale) / -v.z;
      v.applyMatrix4(camera.projectionMatrix);
      return [
        {
          id,
          name,
          radius,
          visualRadius,
          depth,
          blocked: false,
          extent: parent ? 1 : planetRingOuterMultiplier(id),
          x: ((1 + v.x) * size.width) / 2,
          y: ((1 - v.y) * size.height) / 2,
        },
      ];
    });
    if (overview || parent) {
      const radii = overviewRadii(discs, Math.min(size.width, size.height), parent?.id);
      const primary = parent && discs.find((d) => d.id === parent.id);
      discs.forEach((disc, i) => {
        if (
          primary &&
          disc.depth > primary.depth &&
          Math.hypot(disc.x - primary.x, disc.y - primary.y) < primary.radius
        )
          disc.blocked = true;
        const x = disc.x / size.width, y = disc.y / size.height;
        const last = samples.current.get(disc.id);
        if (!last || nowMs - last.time >= 350) {
          const steady = !!last && nowMs - last.time < 700 && Math.hypot(last.x-x,last.y-y) < .008;
          samples.current.set(disc.id, {x,y,time:nowMs,steady});
        }
        sizing.set(disc.id, { scale: radii[i] / disc.radius, pixels: radii[i], blocked: disc.blocked, x, y });
        disc.radius = radii[i];
      });
    }
    if (!enabled || nowMs - lastRun.current < LABEL_PASS_INTERVAL_MS) return;
    lastRun.current = nowMs;
    const next = labelPositions(discs, size.width, size.height, overview, parent?.id, layout);
    setLayout((prev) =>
      sameLayout(prev, next) ? prev : next,
    );
  }, -0.25);
  return (
    <GlobeSizing.Provider value={overview ? sizing : null}>
      <MoonSizing.Provider value={parent ? sizing : null}>
        {pair && <DiameterView pair={pair} display={diameters} select={body=>{
          diameters.close();
          if ('parentPlanetId' in body) onMoonClick(body.parentPlanetId,body.id);
          else if (body.id !== parent?.id) onPlanetClick(body.id);
        }}/>}
        <LabelLayout.Provider value={enabled ? layout : defaults}>{children}</LabelLayout.Provider>
      </MoonSizing.Provider>
    </GlobeSizing.Provider>
  );
}
