import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { XROrigin, useXR } from '@react-three/xr';
import { note } from './launch';
import type { SceneStatus } from './sceneStatus';
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, NormalBlending, PlaneGeometry, Quaternion, Vector3,
  type Group, type Mesh, type MeshBasicMaterial, type PointsMaterial, type Texture, type WebGLRenderer,
} from 'three';
import { planets } from '../data/planets';
import { getMoonsByPlanet, moons } from '../data/moons';
import { sun } from '../data/sun';
import { forgetMoonPosition, getMoonPosition, getPlanetPosition } from '../utils/planetPositions';
import { moonVisualRadius } from '../utils/moonFraming';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { GraphicsQualityContext, type GraphicsQuality } from '../performance/useGraphicsQuality';
import { QUALITY_SETTINGS } from '../performance/qualityPolicy';
import { PlanetOrbit } from '../components/scene/PlanetOrbit';
import { SunMesh } from '../components/scene/Sun';
import { MilkyWay } from '../components/scene/CelestialLayers';
import { RealisticStarField } from '../components/scene/RealisticStarField';
import {
  anchorInFront, arcAround, copyView, hazardsFor, type Hazard, createGrab, createView, dragView, flightView, focusScale, keepClear, measureGrab, originForView, rollAbout, roomReveal, scenePosition, sharedRoll,
  FOCUS_PLACEMENT, PREVIEW_FOCUS_PLACEMENT, PREVIEW_PLACEMENT, ROOM_PLACEMENT, SAFE_SPOT, UNITS_PER_METER,
} from './arPlacement';
import { SpaceHands } from './SpaceHands';
import { LABEL_ASPECT, createGlowTexture, createLabelTexture } from './textSprite';
import { FINGERTIP, POKE_JOINTS, TOUCH_HOVER_METERS, TOUCH_REACH_METERS, bodyInReach, isPoking } from './arTouch';
import type { ArControls, StellaState } from './useArStella';

/** Matches SUN_RADIUS in components/scene/Sun.tsx. */
const SUN_RADIUS = 2;
/** Text heights in real metres, kept the same however far the view is zoomed. */
const LABEL_METERS = 0.035;
const FOCUSED_LABEL_METERS = 0.07;
/** The row of buttons that floats below the view and follows the viewer round the room. */
const BAR = { distance: 0.9, drop: 0.6, buttonHeight: 0.055, spacing: 0.24 };
/** How far the viewer can turn, in radians, or stray, in metres, before the buttons come back in front of them. */
const BAR_SLACK = { angle: 0.7, distance: 0.45 };
/** The dot shown where a hand or controller is pointing, in real metres across. */
const CURSOR_METERS = 0.03;
/** The smallest tap area, in real metres across half its width. Mercury itself is half a centimetre. */
const TAP_RADIUS_METERS = 0.045;
/** Tracking needs a moment after a session starts before the head pose is trustworthy. */
const SETTLE_FRAMES = 20;
/**
 * An app opened from the headset's library starts its session while the headset
 * is still finding the viewer. Placing waits for a tracked head, but only this
 * many frames (about five seconds), in case a headset never reports one.
 */
const TRACKING_PATIENCE_FRAMES = 360;
/** Nearest and farthest distance drawn, in metres. Far planets seen from a small one are over 150 m away. */
const CLIP_RANGE_METERS = [0.05, 500];
/** The dark sky that hides the room while visiting a body, in metres. */
const SKY_RADIUS_METERS = 400;
/** A dusk, not a blackout: the room stays clearly visible behind the stars. */
const SKY_DARKNESS = 0.55;
const FLIGHT_SECONDS = 2.8;
/** How long the room takes to give way to full space, and to come back. */
const SPACE_FADE_SECONDS = 1.5;
/** The real sky is mapped with the celestial pole upwards; this tips it so the planets' paths lie flat. */
const ECLIPTIC_TILT = -23.44 * Math.PI / 180;
/** How far a pinching hand must travel, in metres, before the pinch is a drag and not a tap. */
const DRAG_START_METERS = 0.025;
/** Or how far a wrist must turn, in radians, while both hands are pinching. */
const DRAG_START_TURN = 0.2;

/** Planets are seen close up after a flight, so the headset gets the sharper textures. */
const HEADSET_QUALITY: GraphicsQuality = {
  preference: 'detailed',
  tier: 'standard',
  settings: QUALITY_SETTINGS.standard,
  setPreference: () => {},
  reportFrameWindow: () => {},
};

interface Body {
  id: string;
  name: string;
  radius: number;
  /** For a moon, the planet it circles. */
  parentId?: string;
}

const BODIES: Body[] = [
  { id: 'sun', name: sun.name, radius: SUN_RADIUS },
  ...planets.map((planet) => ({ id: planet.id, name: planet.name, radius: planet.visualRadius })),
];
/** Moons appear, and can be visited, once the viewer has flown to their planet. */
const MOON_BODIES: Body[] = moons.map((moon) => ({
  id: moon.id, name: moon.name, radius: moonVisualRadius(moon.diameter, moon.id), parentId: moon.parentPlanetId,
}));
const BODY_BY_ID = new Map([...BODIES, ...MOON_BODIES].map((body) => [body.id, body]));

const SUN_POSITION = new Vector3();
/** Where a body is now, in scene units. A moon not yet drawn stands in at its planet. */
const positionOf = (body: Body): Vector3 => {
  if (body.id === 'sun') return SUN_POSITION;
  if (body.parentId) return getMoonPosition(body.id) ?? getPlanetPosition(body.parentId) ?? SUN_POSITION;
  return getPlanetPosition(body.id) ?? SUN_POSITION;
};
const bodyPosition = (id: string) => { const body = BODY_BY_ID.get(id); return body ? positionOf(body) : SUN_POSITION; };
const ignoreRaycast = () => null;
const keepInPlace = () => {};
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Scene units per metre right now. Written once a frame by the scene, read by every panel. */
const live = { scale: UNITS_PER_METER, up: new Vector3(0, 1, 0) };

/** Where a hand or controller is pointing right now, in scene units. */
const aim = { point: new Vector3(), target: null as object | null };
const setAim = (point: Vector3, target: object) => { aim.point.copy(point); aim.target = target; };
const clearAim = (target: object) => { if (aim.target === target) aim.target = null; };
const pointAt = (target: object) => ({
  onPointerMove: (e: { point: Vector3 }) => setAim(e.point, target),
  onPointerOut: () => clearAim(target),
});

/**
 * A pinch or trigger pull is a tap if the hand lets go without moving, and a
 * drag of the whole scene if it moves first. A tap is held here until then.
 */
const pinch = { pendingTap: null as string | null, onButton: false };
const holdTap = (id: string) => { pinch.pendingTap = id; };
const takeTap = () => { const id = pinch.pendingTap; pinch.pendingTap = null; return id; };
const pressedButton = (pressed: boolean) => { pinch.onButton = pressed; };

const UNIT_PLANE = new PlaneGeometry(1, 1);
const viewerPosition = new Vector3();
const viewerNow = new Vector3();
const drift = new Vector3();
const neededNudge = new Vector3();

/** Stars for the dark sky, scattered evenly. The same sky every time. */
const STAR_GEOMETRY = (() => {
  const count = 1400;
  const positions = new Float32Array(count * 3);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    const y = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const ring = Math.sqrt(1 - y * y);
    const radius = SKY_RADIUS_METERS * 0.95;
    positions.set([Math.cos(angle) * ring * radius, y * radius, Math.sin(angle) * ring * radius], i * 3);
  }
  return new BufferGeometry().setAttribute('position', new BufferAttribute(positions, 3));
})();

interface PanelProps {
  texture: Texture;
  /** Height in real metres; the width follows from `aspect`. */
  meters?: number;
  aspect?: number;
  /** Height in the units of the panel's parent instead: scene units for the glow, metres for room-fixed panels. */
  size?: number;
  /** Called every frame to move the panel; it then turns to face the viewer. */
  place: (panel: Mesh, height: number) => void;
  additive?: boolean;
  onClick?: () => void;
}

/**
 * A flat textured panel that faces the viewer and stays upright. Sprites are
 * not used: three.js sizes them in view space, so under a scaled viewer origin
 * they come out many times too large in the headset.
 */
function Panel({ texture, meters = 0, aspect = 1, size, place, additive = false, onClick }: PanelProps) {
  const ref = useRef<Mesh>(null);
  const aiming = useMemo(() => pointAt({}), []);
  useEffect(() => () => texture.dispose(), [texture]);
  useFrame(({ camera }) => {
    const panel = ref.current;
    if (!panel) return;
    const height = size ?? meters * live.scale;
    panel.scale.set(height * aspect, height, 1);
    place(panel, height);
    // Upright in the room, however the scene has been tipped.
    panel.up.copy(live.up);
    panel.lookAt(camera.getWorldPosition(viewerPosition));
  });
  return (
    <mesh
      ref={ref}
      geometry={UNIT_PLANE}
      // Panels without a tap action never take input, so they cannot swallow a tap aimed at a planet.
      raycast={onClick ? undefined : ignoreRaycast}
      // Acting on the press, not the release: a hand wobbles off a small target before letting go.
      // Holding a button is not taking hold of the scene.
      onPointerDown={onClick && ((e) => { e.stopPropagation(); pressedButton(true); onClick(); })}
      {...(onClick ? aiming : null)}
    >
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} blending={additive ? AdditiveBlending : NormalBlending} />
    </mesh>
  );
}

function BodyLabel({ body, large }: { body: Body; large: boolean }) {
  const texture = useMemo(() => createLabelTexture(body.name), [body.name]);
  return (
    <Panel
      texture={texture}
      meters={large ? FOCUSED_LABEL_METERS : LABEL_METERS}
      aspect={LABEL_ASPECT}
      place={(panel, height) => {
        const position = bodyPosition(body.id);
        panel.position.copy(position).addScaledVector(live.up, -(body.radius + height * 0.65));
      }}
    />
  );
}

const STELLA_TEXT: Record<StellaState, string> = {
  unavailable: '',
  off: 'Talk to Stella',
  connecting: 'Calling Stella…',
  on: 'Stop Stella',
  error: 'Stella can’t talk now',
};

/** One of the buttons in the row below the view. Sits under the viewer's origin, so it is sized in metres. */
function BarButton({ text, place, onClick }: { text: string; place: (panel: Mesh) => void; onClick: () => void }) {
  const texture = useMemo(() => createLabelTexture(text, { button: true }), [text]);
  return <Panel texture={texture} size={BAR.buttonHeight} aspect={LABEL_ASPECT} onClick={onClick} place={place} />;
}

/** A glowing dot where the hand or controller is pointing, so it is clear what a pinch will choose. */
function AimDot() {
  const texture = useMemo(() => createGlowTexture(), []);
  return (
    <Panel
      texture={texture}
      meters={CURSOR_METERS}
      additive
      place={(panel) => {
        panel.visible = aim.target != null;
        panel.position.copy(aim.point);
      }}
    />
  );
}

/**
 * An invisible ball around a body that takes the taps for it. The planets are
 * a centimetre or two across in the room view, far too small to point at.
 */
function TapTarget({ body, onTap, onHover }: { body: Body; onTap: () => void; onHover: (over: boolean) => void }) {
  const ref = useRef<Mesh>(null);
  const aiming = useMemo(() => pointAt({}), []);
  useFrame(() => {
    if (!ref.current) return;
    ref.current.position.copy(bodyPosition(body.id));
    ref.current.scale.setScalar(Math.max(body.radius * 1.25, TAP_RADIUS_METERS * live.scale));
  });
  return (
    <mesh
      ref={ref}
      onPointerDown={(e) => { e.stopPropagation(); onTap(); }}
      onPointerOver={() => onHover(true)}
      onPointerMove={aiming.onPointerMove}
      onPointerOut={() => { aiming.onPointerOut(); onHover(false); }}
    >
      <sphereGeometry args={[1, 16, 12]} />
      <meshBasicMaterial colorWrite={false} depthWrite={false} />
    </mesh>
  );
}

function SunGlow() {
  const texture = useMemo(() => createGlowTexture(), []);
  return <Panel texture={texture} size={SUN_RADIUS * 5} additive place={keepInPlace} />;
}

const forward = new Vector3();
const fingertip = new Vector3();
const fingerJoints = POKE_JOINTS.map(() => new Vector3());
/** Stands for a fingertip in the aiming-dot bookkeeping, one per hand. */
const FINGER_AIM = { left: {}, right: {}, none: {} };
const barIdeal = new Vector3();
const toBar = new Vector3();

/** Everything the per-frame flight animation keeps between frames. */
const createFlight = () => ({
  /** How far the room has given way to full space, from 0 to 1, and where the viewer stood when they asked for it. */
  space: 0,
  spot: new Vector3(),
  /** The hands or controllers pinching now, where each began, and whether they have moved enough to be dragging. */
  grips: new Map<XRInputSource, { start: Vector3; now: Vector3; turnStart: Quaternion; turnNow: Quaternion; placed: boolean }>(),
  dragging: false,
  /** Set when the hands holding the scene change, so the drag carries on from where things are. */
  regrip: true,
  grabStart: createGrab(),
  grabNow: createGrab(),
  grabView: createView(),
  placed: false,
  frames: 0,
  /** Frames spent waiting for the headset to find the viewer. */
  waited: 0,
  /** Where the Sun rests in the room view, in metres. */
  home: new Vector3(),
  /** The middle of the row of buttons, in metres, where it is heading, and which way the row runs. */
  bar: new Vector3(),
  barTarget: new Vector3(),
  barRight: new Vector3(1, 0, 0),
  from: createView(),
  to: createView(),
  now: createView(),
  targetId: 'sun',
  /** A moon the viewer has asked for that is not drawn yet; the flight starts when it is. */
  awaitedId: null as string | null,
  awaitedFrames: 0,
  /**
   * Both ends of a flight keep orbiting while it is under way. It sets out in step with the body it is
   * leaving, so that body does not slide away underfoot, and is in step with its destination by half way,
   * so the destination glides in straight instead of swinging sideways as it orbits.
   */
  leavingId: 'sun',
  /** Where the flight began, measured from the body it is leaving, and where both bodies were then and are now. */
  leavingOffset: new Vector3(),
  leavingThen: new Vector3(),
  leavingNow: new Vector3(),
  arrivingThen: new Vector3(),
  /** How far the flight swings out to pass round anything in its way, in scene units. */
  arc: new Vector3(),
  /** Where the viewer's head was, in room metres, when the flight was planned. */
  head: new Vector3(),
  /** What the flight must not pass through, and the push that is keeping it out of anything that has drifted into its way. */
  inTheWay: [] as Hazard[],
  nudge: new Vector3(),
  fromDarkness: 0,
  toDarkness: 0,
  darkness: 0,
  elapsed: FLIGHT_SECONDS,
  /** The body each hand's fingertip is on, so one poke gives one flight. */
  touching: { left: null as string | null, right: null as string | null, none: null as string | null },
});

/**
 * The solar system at room scale. Tapping a body flies the viewer to it: the
 * room fades into a starry sky and the body grows to fill the view, while the
 * orbits carry on. A planet's moons appear once it is visited, and can be
 * visited in turn. Works in a headset session and, with the same layout, as an
 * ordinary on-screen preview before a session starts.
 */
interface ArSceneProps {
  /** Filled in by the scene so the voice guide can fly the viewer around. */
  controlsRef: RefObject<ArControls | null>;
  stella: StellaState;
  /** Kept up to date so the page can say how far the scene has got. */
  statusRef: RefObject<SceneStatus>;
  onStellaTap: () => void;
  /** Called when a visit begins or ends, with the body visited or null. */
  onFocusChange: (id: string | null) => void;
  /** Ends the headset session. */
  onLeave: () => void;
}

export function ArScene({ controlsRef, stella, statusRef, onStellaTap, onFocusChange, onLeave }: ArSceneProps) {
  const origin = useRef<Group>(null);
  const system = useRef<Group>(null);
  const sky = useRef<MeshBasicMaterial>(null);
  const stars = useRef<PointsMaterial>(null);
  const skyGroup = useRef<Group>(null);
  const realSky = useRef<Group>(null);
  const camera = useThree((state) => state.camera);
  const session = useXR((xr) => xr.session);
  const reducedMotion = useReducedMotion();

  // A visit belongs to the session it began in; starting or ending a session returns to the room.
  const [visit, setVisit] = useState<{ id: string; session: typeof session } | null>(null);
  const focusId = visit && visit.session === session ? visit.id : null;
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  // The planet whose moons are drawn: the last one visited, so they do not vanish mid-flight on the way out.
  const [moonsOf, setMoonsOf] = useState<string | null>(null);
  // Full space, like a visit, ends with the session it was switched on in.
  const [space, setSpace] = useState<{ session: typeof session } | null>(null);
  const spaceOn = space != null && session != null && space.session === session;
  // The detailed sky is only fetched once somebody asks for it.
  const [skyWanted, setSkyWanted] = useState(false);
  const spaceDim = useRef(1);
  const spot = useRef<Mesh>(null);
  const spotMaterial = useRef<MeshBasicMaterial>(null);
  // True once the viewer has dragged the room view somewhere, so there is a way to put it back.
  const [moved, setMoved] = useState(false);

  // The viewer moves with the origin, so scaling the origin scales the viewer.
  useEffect(() => {
    const group = origin.current;
    if (!group) return;
    group.add(camera);
    return () => void group.remove(camera);
  }, [camera]);

  const flightRef = useRef(createFlight());

  // Re-place the system in front of the viewer whenever a session starts or ends.
  useEffect(() => {
    const flight = flightRef.current;
    flight.placed = false;
    flight.frames = 0;
    flight.waited = 0;
    statusRef.current.placed = false;
    if (system.current) system.current.visible = false;
  }, [session, statusRef]);

  useEffect(() => {
    const status = statusRef.current;
    status.mounted = true;
    note('scene loaded');
    return () => { status.mounted = false; };
  }, [statusRef]);

  const heading = () => forward.set(0, 0, -1).applyQuaternion(camera.quaternion);

  /** Starts the flight itself, once the destination's place is known. */
  const takeOff = (body: Body | null) => {
    const flight = flightRef.current;
    flight.awaitedId = null;
    copyView(flight.now, flight.from);
    flight.leavingId = flight.targetId;
    flight.leavingThen.copy(flight.leavingNow.copy(flight.to.focus));
    flight.leavingOffset.subVectors(flight.from.focus, flight.leavingThen);
    flight.regrip = true;
    flight.fromDarkness = flight.darkness;
    flight.elapsed = 0;
    if (body) {
      flight.targetId = body.id;
      flight.to.scale = focusScale(body.radius);
      flight.to.turn.copy(flight.from.turn);
      anchorInFront(camera.position, heading(), session ? FOCUS_PLACEMENT : PREVIEW_FOCUS_PLACEMENT, flight.to.anchor);
      flight.toDarkness = SKY_DARKNESS;
    } else {
      flight.targetId = 'sun';
      flight.to.scale = UNITS_PER_METER;
      flight.to.turn.identity();
      flight.to.anchor.copy(flight.home);
      flight.toDarkness = 0;
    }
    flight.arrivingThen.copy(flight.to.focus.copy(bodyPosition(flight.targetId)));
    // Everything drawn at the destination is something not to fly through, the destination included:
    // the flight ends beside it, and must not cut through it to get there.
    const family = body ? body.parentId ?? body.id : null;
    const drawn = [...BODIES, ...MOON_BODIES.filter((moon) => moon.parentId === family && getMoonPosition(moon.id))]
      .map((other) => ({ centre: positionOf(other), radius: other.radius }));
    flight.inTheWay = hazardsFor(flight.from, flight.to, flight.head.copy(camera.position), drawn);
    arcAround(flight.from, flight.to, flight.head, flight.inTheWay, flight.arc);
  };

  /** Fly to a body, or back to the room view when no body is given. */
  const flyTo = (body: Body | null) => {
    const flight = flightRef.current;
    if (!flight.placed) return false;
    if (!body) setMoved(false);
    if (body) setMoonsOf(body.parentId ?? body.id);
    setVisit(body && { id: body.id, session });
    onFocusChange(body?.id ?? null);
    // A moon is only given a place once its planet's moons are drawn, a frame or two from now.
    if (body?.parentId && !getMoonPosition(body.id)) { flight.awaitedId = body.id; flight.awaitedFrames = 0; }
    else takeOff(body);
    return true;
  };

  // Runs after the planets have moved this frame and before the panels are laid out.
  useFrame(({ gl, camera: viewer }, delta, frame: XRFrame | undefined) => {
    const flight = flightRef.current;
    if (!origin.current || !system.current) return;
    if (!flight.placed) {
      if (session) {
        if (!gl.xr.isPresenting) return;
        const space = gl.xr.getReferenceSpace();
        const pose = space ? frame?.getViewerPose(space) : null;
        const tracked = pose != null && !pose.emulatedPosition && session.visibilityState !== 'hidden';
        statusRef.current.tracked = tracked;
        // Until the head is tracked its position is a guess, and the system would be left wherever that guess pointed.
        if (!tracked && ++flight.waited < TRACKING_PATIENCE_FRAMES) { flight.frames = 0; return; }
        if (++flight.frames < SETTLE_FRAMES) return;
      }
      anchorInFront(viewer.position, heading(), session ? ROOM_PLACEMENT : PREVIEW_PLACEMENT, flight.home);
      flight.bar.copy(anchorInFront(viewer.position, heading(), BAR, flight.barTarget));
      flight.targetId = 'sun';
      flight.to.scale = UNITS_PER_METER;
      flight.to.turn.identity();
      flight.to.anchor.copy(flight.home);
      flight.toDarkness = 0;
      flight.space = 0;
      flight.elapsed = FLIGHT_SECONDS;
      flight.placed = true;
      statusRef.current.placed = true;
      note(session ? 'solar system placed in the room' : 'solar system placed on the page');
      system.current.visible = true;
    }

    // If a moon is never drawn, the flight goes to where its planet is rather than never leaving.
    if (flight.awaitedId && (getMoonPosition(flight.awaitedId) || ++flight.awaitedFrames > 120)) takeOff(BODY_BY_ID.get(flight.awaitedId) ?? null);

    flight.elapsed = reducedMotion ? FLIGHT_SECONDS : Math.min(flight.elapsed + delta, FLIGHT_SECONDS);
    const progress = easeInOut(flight.elapsed / FLIGHT_SECONDS);
    // The destination keeps orbiting during and after the flight, and the view follows it. The start of
    // the flight is carried along with it, or the destination would drift sideways on its way in.
    flight.to.focus.copy(bodyPosition(flight.targetId));
    if (flight.elapsed < FLIGHT_SECONDS) {
      // A moon that is no longer drawn has no place; the flight leaves from where it last was.
      const leaving = BODY_BY_ID.get(flight.leavingId);
      if (leaving && (!leaving.parentId || getMoonPosition(leaving.id))) flight.leavingNow.copy(positionOf(leaving));
      const inStep = smooth(Math.min(Math.max((progress - 0.25) / 0.5, 0), 1));
      flight.from.focus.copy(flight.leavingNow).add(flight.leavingOffset)
        .addScaledVector(drift.subVectors(flight.to.focus, flight.arrivingThen).sub(flight.leavingNow).add(flight.leavingThen), inStep);
    }
    const view = flightView(flight.from, flight.to, progress, flight.arc, flight.head, flight.now);
    // The route was planned with everything where it was at take-off; this keeps it clear of what has moved since.
    if (flight.elapsed < FLIGHT_SECONDS) {
      // It lets go over the last of the flight, so the arrival is exactly where the viewer was promised.
      const needed = keepClear(scenePosition(view, flight.head, viewerNow), flight.inTheWay, neededNudge)
        .multiplyScalar(1 - smooth(Math.max((progress - 0.85) / 0.15, 0)));
      flight.nudge.lerp(needed, 1 - Math.exp(-delta * 30));
      view.focus.add(flight.nudge);
    } else {
      flight.nudge.set(0, 0, 0);
    }
    originForView(view, origin.current.position);
    origin.current.quaternion.copy(view.turn).invert();
    live.up.set(0, 1, 0).applyQuaternion(origin.current.quaternion);
    // The real sky keeps its place against the planets, so it turns and tips with them.
    realSky.current?.quaternion.copy(view.turn);
    origin.current.scale.setScalar(view.scale);
    live.scale = view.scale;

    // The buttons stay put while the viewer looks around, and drift back in
    // front once the viewer has turned or walked away from them.
    const ideal = anchorInFront(viewer.position, heading(), BAR, barIdeal);
    // Looking steeply down, at the buttons themselves, gives no reliable heading; leave them be.
    const level = forward.setY(0).lengthSq() > 0.1;
    const turned = toBar.copy(flight.barTarget).sub(viewer.position).setY(0).angleTo(forward) > BAR_SLACK.angle;
    if (level && (turned || ideal.distanceTo(flight.barTarget) > BAR.distance + BAR_SLACK.distance || Math.abs(ideal.y - flight.barTarget.y) > BAR_SLACK.distance / 2)) {
      flight.barTarget.copy(ideal);
    }
    flight.bar.lerp(flight.barTarget, reducedMotion ? 1 : 1 - Math.exp(-delta * 5));
    // To the viewer's right: for a level heading (x, 0, z) that is (-z, 0, x).
    toBar.copy(flight.bar).sub(viewer.position).setY(0).normalize();
    flight.barRight.set(-toBar.z, 0, toBar.x);

    flight.darkness = flight.fromDarkness + (flight.toDarkness - flight.fromDarkness) * progress;
    // Full space only holds on the viewer's spot: step off it and the room comes back.
    const fade = reducedMotion ? 1 : delta / SPACE_FADE_SECONDS;
    flight.space = Math.min(Math.max(flight.space + Math.min(Math.max((spaceOn ? 1 : 0) - flight.space, -fade), fade), 0), 1);
    const strayed = Math.hypot(viewer.position.x - flight.spot.x, viewer.position.z - flight.spot.z);
    const immersion = flight.space * (1 - roomReveal(strayed));
    const skyOpacity = flight.darkness + (1 - flight.darkness) * immersion;
    if (sky.current) sky.current.opacity = skyOpacity;
    if (stars.current) stars.current.opacity = flight.darkness / SKY_DARKNESS * (1 - immersion);
    if (skyGroup.current) skyGroup.current.visible = skyOpacity > 0.002;
    spaceDim.current = 1 - immersion;
    // A ring on the floor marks the spot, and stays lit to show the way back to it.
    if (spot.current && spotMaterial.current) {
      spot.current.visible = flight.space > 0.002;
      spot.current.position.set(flight.spot.x, 0.01, flight.spot.z);
      spotMaterial.current.opacity = flight.space * 0.6;
    }

    // A headset measures the clip range in metres. On a flat screen three.js
    // ignores the origin's scale for the view, so the range is in scene units.
    const unit = session ? 1 : view.scale;
    const near = CLIP_RANGE_METERS[0] * unit;
    const far = CLIP_RANGE_METERS[1] * unit;
    if ('near' in viewer && (viewer.near !== near || viewer.far !== far)) {
      viewer.near = near;
      viewer.far = far;
      viewer.updateProjectionMatrix();
    }
  }, -1);

  // Moons that are no longer drawn have no place; one kept from an earlier visit would send a flight astray.
  useEffect(() => () => {
    if (moonsOf) for (const moon of getMoonsByPlanet(moonsOf)) forgetMoonPosition(moon.id);
  }, [moonsOf]);

  const focused = focusId ? BODY_BY_ID.get(focusId) : undefined;
  // While visiting a planet or one of its moons, that planet's moons can be chosen too.
  const family = focused ? focused.parentId ?? focused.id : null;
  const tappable = family ? [...BODIES, ...MOON_BODIES.filter((moon) => moon.parentId === family)] : BODIES;
  /** One step back: from a moon to its planet, from anything else to the room. */
  const back = () => flyTo(focused?.parentId ? BODY_BY_ID.get(focused.parentId) ?? null : null);
  // Tapping the body being visited steps back; tapping any other flies there.
  const tap = (id: string) => (id === focusId ? back() : flyTo(BODY_BY_ID.get(id) ?? null));

  /** A poke with an outstretched index finger chooses a body, the same as pointing and pinching. */
  const touchWithFingers = (gl: WebGLRenderer, flight: ReturnType<typeof createFlight>, scale: number) => {
    const frame = gl.xr.getFrame() as XRFrame | null;
    const space = gl.xr.getReferenceSpace();
    if (!session || !frame?.getJointPose || !space) return;
    for (const source of session.inputSources) {
      if (!source.hand) continue;
      const hand = source.handedness;
      const aimToken = FINGER_AIM[hand];
      let touched: Body | null = null;
      let near = false;
      const tracked = POKE_JOINTS.every((name, i) => {
        const joint = source.hand!.get(name);
        const pose = joint && frame.getJointPose!(joint, space);
        if (pose) fingerJoints[i].copy(pose.transform.position);
        return pose != null;
      });
      // Nothing can be chosen mid-flight: the bodies are rushing past the viewer's hands.
      if (tracked && isPoking(fingerJoints) && flight.elapsed >= FLIGHT_SECONDS && !flight.dragging) {
        // Joints come in room metres.
        scenePosition(flight.now, fingerJoints[FINGERTIP], fingertip);
        touched = bodyInReach(fingertip, tappable, positionOf, TOUCH_REACH_METERS * scale);
        near = touched != null || bodyInReach(fingertip, tappable, positionOf, TOUCH_HOVER_METERS * scale) != null;
      }
      if (near) setAim(fingertip, aimToken);
      else clearAim(aimToken);
      const id = touched?.id ?? null;
      if (id && id !== flight.touching[hand]) tap(id);
      flight.touching[hand] = id;
    }
  };
  /**
   * Pinch and move to take hold of the scene: one hand slides it, two hands
   * stretch it bigger or smaller and turn it. Works anywhere, not just on a body.
   */
  const dragWithHands = (gl: WebGLRenderer, flight: ReturnType<typeof createFlight>) => {
    const frame = gl.xr.getFrame() as XRFrame | null;
    const space = gl.xr.getReferenceSpace();
    if (!frame || !space || flight.grips.size === 0) return;
    // Nothing can be dragged mid-flight, or by a hand that is holding a button.
    if (pinch.onButton || flight.elapsed < FLIGHT_SECONDS) { flight.regrip = true; return; }
    type Grip = typeof flight.grips extends Map<XRInputSource, infer G> ? G : never;
    let first: Grip | null = null;
    let second: Grip | null = null;
    for (const [source, grip] of flight.grips) {
      const pose = frame.getPose(source.gripSpace ?? source.targetRaySpace, space);
      if (!pose) { flight.regrip = true; return; }
      grip.now.copy(pose.transform.position);
      grip.turnNow.copy(pose.transform.orientation);
      if (!grip.placed) { grip.start.copy(grip.now); grip.turnStart.copy(grip.turnNow); grip.placed = true; }
      const moving = grip.now.distanceTo(grip.start) > DRAG_START_METERS
        || (flight.grips.size > 1 && grip.turnNow.angleTo(grip.turnStart) > DRAG_START_TURN);
      if (!flight.dragging && moving) {
        flight.dragging = true;
        flight.regrip = true;
        takeTap();
        if (!focused) setMoved(true);
      }
      if (!first) first = grip;
      else if (!second) second = grip;
    }
    if (!flight.dragging || !first) return;
    if (flight.regrip) {
      // Start again from how the hands are now.
      first.turnStart.copy(first.turnNow);
      second?.turnStart.copy(second.turnNow);
      measureGrab(first.now, second?.now ?? null, 0, flight.grabStart);
      copyView(flight.to, flight.grabView);
      flight.regrip = false;
      return;
    }
    // Rolling both wrists forward or back, about the line between the hands, tips the scene over.
    measureGrab(first.now, second?.now ?? null, 0, flight.grabNow);
    if (second) {
      const axis = flight.grabNow.direction;
      flight.grabNow.roll = sharedRoll(rollAbout(axis, first.turnStart, first.turnNow), rollAbout(axis, second.turnStart, second.turnNow));
    }
    dragView(flight.grabView, flight.grabStart, flight.grabNow, flight.to);
  };

  // After the view has been worked out for this frame.
  useFrame(({ gl }) => {
    dragWithHands(gl, flightRef.current);
    touchWithFingers(gl, flightRef.current, live.scale);
  }, -1);

  // A pinch that ends without having moved is a tap on whatever it began on.
  const tapRef = useRef(tap);
  useEffect(() => {
    if (!session) return;
    const flight = flightRef.current;
    const start = (event: XRInputSourceEvent) => {
      if (flight.grips.size === 0) { takeTap(); pressedButton(false); flight.dragging = false; }
      flight.grips.set(event.inputSource, { start: new Vector3(), now: new Vector3(), turnStart: new Quaternion(), turnNow: new Quaternion(), placed: false });
      flight.regrip = true;
    };
    const end = (event: XRInputSourceEvent) => {
      flight.grips.delete(event.inputSource);
      flight.regrip = true;
      if (flight.grips.size > 0) return;
      const id = takeTap();
      if (id && !flight.dragging) tapRef.current(id);
      flight.dragging = false;
      pressedButton(false);
    };
    session.addEventListener('selectstart', start);
    session.addEventListener('selectend', end);
    return () => {
      session.removeEventListener('selectstart', start);
      session.removeEventListener('selectend', end);
      flight.grips.clear();
      flight.dragging = false;
      takeTap();
      pressedButton(false);
    };
  }, [session]);

  const toggleSpace = () => {
    if (!spaceOn) {
      flightRef.current.spot.copy(camera.position);
      setSkyWanted(true);
    }
    setSpace(spaceOn ? null : { session });
  };

  // Always within reach, wherever the viewer has flown or turned. Stella and leaving only make sense in a headset.
  const buttons: Array<'home' | 'space' | 'stella' | 'leave'> = [];
  if (focused || moved) buttons.push('home');
  if (session) buttons.push('space');
  if (session && stella !== 'unavailable') buttons.push('stella');
  if (session) buttons.push('leave');
  const pressButton = { home: () => void flyTo(null), space: toggleSpace, stella: onStellaTap, leave: onLeave };
  const buttonText = { home: focused ? 'Fly home' : 'Put it back', space: spaceOn ? 'Back to my room' : 'Go to space', stella: STELLA_TEXT[stella], leave: 'Leave' };

  // The voice guide flies the viewer with the same moves as a tap.
  useEffect(() => {
    tapRef.current = tap;
    controlsRef.current = {
      flyTo: (id) => flyTo(id ? BODY_BY_ID.get(id) ?? null : null),
      back,
      focusId: () => focusId,
    };
    return () => { controlsRef.current = null; };
  });

  return (
    <GraphicsQualityContext.Provider value={HEADSET_QUALITY}>
      <XROrigin ref={origin} scale={UNITS_PER_METER}>
        {/* Fixed to the room, so the stars hold still while the planets fly past. */}
        <group ref={skyGroup} visible={false}>
          <mesh renderOrder={-110} raycast={ignoreRaycast}>
            <sphereGeometry args={[SKY_RADIUS_METERS, 24, 16]} />
            <meshBasicMaterial ref={sky} color="#02030a" side={BackSide} transparent opacity={0} depthWrite={false} toneMapped={false} />
          </mesh>
          <points renderOrder={-9} geometry={STAR_GEOMETRY} raycast={ignoreRaycast}>
            <pointsMaterial ref={stars} color="#dfe6ff" size={2} sizeAttenuation={false} transparent opacity={0} depthWrite={false} toneMapped={false} />
          </points>
          {/* Full space: the real Milky Way and the real bright stars, where they are in the sky. */}
          {skyWanted && (
            <group ref={realSky}>
              <group rotation={[ECLIPTIC_TILT, 0, 0]}>
                <MilkyWay dimRef={spaceDim} opacity={0.4} />
                <RealisticStarField dimRef={spaceDim} />
              </group>
            </group>
          )}
        </group>
        <SpaceHands hiddenRef={spaceDim} />
        <mesh ref={spot} visible={false} rotation={[-Math.PI / 2, 0, 0]} raycast={ignoreRaycast}>
          <ringGeometry args={[SAFE_SPOT.radius - 0.02, SAFE_SPOT.radius, 64]} />
          <meshBasicMaterial ref={spotMaterial} color="#7fb4ff" transparent opacity={0} depthWrite={false} toneMapped={false} />
        </mesh>
        {buttons.map((button, index) => (
          <BarButton
            key={button}
            text={buttonText[button]}
            onClick={pressButton[button]}
            place={(panel) => {
              const flight = flightRef.current;
              panel.visible = flight.placed;
              panel.position.copy(flight.bar).addScaledVector(flight.barRight, (index - (buttons.length - 1) / 2) * BAR.spacing);
            }}
          />
        ))}
      </XROrigin>
      <group ref={system} visible={false}>
        {/* Brighter than the flat-screen app: in a lit room an unlit night side reads as a black hole. */}
        <ambientLight intensity={0.7} />
        <pointLight position={[0, 0, 0]} intensity={1.0} color="#fff8ee" decay={0} />
        <SunGlow />
        {/* The bodies bring hit areas of their own from the flat-screen app, some larger than the
            tap targets below and so in front of them. Here the tap targets alone take input. */}
        <group pointerEvents="none">
        <SunMesh showLabel={false} paused={reducedMotion} />
        {planets.map((planet) => (
          <PlanetOrbit
            key={planet.id}
            planet={planet}
            moons={planet.id === moonsOf ? getMoonsByPlanet(planet.id) : undefined}
            showMoons={planet.id === moonsOf}
            showMoonLabels={false}
            moonsInteractive={false}
            paused={reducedMotion}
            showLabel={false}
          />
        ))}
        </group>
        {tappable.map((body) => (
          <TapTarget key={body.id} body={body} onTap={() => (flightRef.current.grips.size > 0 ? holdTap(body.id) : void tap(body.id))} onHover={(over) => setHoveredId((current) => (over ? body.id : current === body.id ? null : current))} />
        ))}
        {/* The name grows when pointed at, so it is clear what a tap will choose. */}
        {tappable.map((body) => <BodyLabel key={body.id} body={body} large={body.id === focusId || body.id === hoveredId} />)}
        <AimDot />
      </group>
    </GraphicsQualityContext.Provider>
  );
}
