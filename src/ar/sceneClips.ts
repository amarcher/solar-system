import type { CanvasTexture } from 'three';
import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { canPreviewScene, sceneIdForPoster } from '../features/pilot/sceneClips';
import { paintPoster } from './controlIcon';

type Choice = { path?: string; label: string; icon: string };

// A rotorcraft model borrows the dunes thumbnail. Never preview a landing
// when the action actually opens that tabletop model.
function clipId(item: Choice) {
  return item.icon !== 'journey' && item.icon !== 'rotor' && item.path ? sceneIdForPoster(item.path) : '';
}

export function useHeadsetPreview(
  session: XRSession | undefined,
  scope: string | undefined,
  pointed: () => Choice | undefined,
  keepVisible: () => void,
) {
  const [active, setActive] = useState<{ scope: string; label: string; id: string; voice: boolean }>();
  const hover = useRef<{ label?: string; since: number; requested: boolean }>({ since: 0, requested: false });
  useEffect(() => {
    const stop = () => setActive(undefined);
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    motion.addEventListener('change', stop);
    document.addEventListener('visibilitychange', stop);
    session?.addEventListener('visibilitychange', stop);
    return () => {
      motion.removeEventListener('change', stop);
      document.removeEventListener('visibilitychange', stop);
      session?.removeEventListener('visibilitychange', stop);
    };
  }, [session]);

  function start(item: Choice, voice = true, targetScope = scope) {
    if (!targetScope || session?.visibilityState !== 'visible') return false;
    const id = clipId(item);
    const play = !!id && navigator.onLine !== false && canPreviewScene(id);
    // Even when motion is disabled, “open that one” should refer to
    // the picture Stella just selected rather than a parked controller.
    if (!voice && !play) return false;
    // A spoken choice wins over a ray already resting on another picture.
    hover.current.requested = true;
    keepVisible();
    setActive({ scope:targetScope, label: item.label, id: play ? id : '', voice });
    return play;
  }
  useFrame(() => {
    const item = scope ? pointed() : undefined;
    const last = hover.current;
    if (active && (active.scope !== scope || (!active.voice && item?.label !== active.label)))
      setActive(undefined);
    if (item?.label !== last.label) {
      if (item?.icon === 'journey') keepVisible();
      if (active?.voice && item && item.label !== active.label) setActive(undefined);
      hover.current = {
        label: item?.label,
        since: performance.now(),
        requested: !!active && item?.label === active.label,
      };
    } else if (item && !last.requested && performance.now() - last.since > 550) {
      last.requested = true;
      start(item, false);
    }
  });
  return { start, playing: active?.scope === scope ? active : undefined };
}

// The same small canvas is sampled in both eyes. Keep the poster in place
// until a frame is decoded. Updating at video cadence avoids a copy per eye.
export function animatePoster(texture: CanvasTexture, poster: CanvasImageSource, id: string) {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.disablePictureInPicture = true;
  let disposed = false;
  let frame = 0;
  function paint() {
    if (disposed || video.readyState < 2) return;
    paintPoster(texture.image, video);
    texture.needsUpdate = true;
  }
  function next() {
    if (disposed) return;
    paint();
    frame = video.requestVideoFrameCallback(next);
  }
  function stop() {
    if (disposed) return;
    disposed = true;
    if (frame) video.cancelVideoFrameCallback(frame);
    video.onended = video.onerror = video.ontimeupdate = null;
    video.pause();
    video.removeAttribute('src');
    video.load();
    paintPoster(texture.image, poster);
    texture.needsUpdate = true;
  }
  video.onended = video.onerror = stop;
  video.src = '/scenes/' + id + '.mp4';
  if ('requestVideoFrameCallback' in video) frame = video.requestVideoFrameCallback(next);
  else (video as HTMLVideoElement).ontimeupdate = paint;
  void video.play().catch(stop);
  return stop;
}
