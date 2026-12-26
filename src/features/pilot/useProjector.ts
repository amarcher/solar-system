import { useEffect, useRef, useState } from 'react';

// One local video track, straight from the existing renderer. Never capture
// the desktop, microphone, page overlays or a second simulation clock.
function present(canvas: HTMLCanvasElement, audience: Window, ended: (failure?: string) => void) {
  const doc = audience.document;
  audience.opener = null;
  doc.title = 'Space Explorer';
  doc.documentElement.style.cssText = 'background:#000;overflow:hidden';
  doc.body.style.margin = '0';
  const video = doc.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.style.cssText = 'display:block;width:100vw;height:100vh;object-fit:contain;cursor:none';
  video.setAttribute('aria-label', 'Live view from Space Explorer. Double click for full screen.');
  const ring = doc.createElement('div');
  ring.style.cssText =
    'position:fixed;width:3.5vmin;aspect-ratio:1;border:2px solid #ffd38a;border-radius:50%;transform:translate(-50%,-50%);box-shadow:0 0 10px #000,inset 0 0 7px #000;pointer-events:none';
  ring.hidden = true;
  doc.body.append(video, ring);

  const stream = canvas.captureStream(30);
  const events = new AbortController();
  const { signal } = events;
  const stop = (reason?: string, closeWindow = true) => {
    if (signal.aborted) return;
    events.abort();
    window.clearTimeout(timeout);
    stream.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
    if (closeWindow && !audience.closed) audience.close();
    ended(reason);
  };
  const close = () => stop();
  const failed = () => stop('Presentation interrupted. Try opening it again.');
  // The presenter can point without steering. Account for both kinds of
  // letterboxing when the projector is a different shape from the monitor.
  const hide = () => {
    ring.hidden = true;
  };
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!e.shiftKey || e.target !== canvas || !video.videoWidth) return hide();
      const rect = canvas.getBoundingClientRect();
      const scale = Math.min(video.clientWidth / video.videoWidth, video.clientHeight / video.videoHeight);
      ring.style.left =
        video.clientWidth / 2 +
        ((e.clientX - rect.left) / rect.width - 0.5) * video.videoWidth * scale +
        'px';
      ring.style.top =
        video.clientHeight / 2 +
        ((e.clientY - rect.top) / rect.height - 0.5) * video.videoHeight * scale +
        'px';
      ring.hidden = false;
    },
    { signal },
  );
  window.addEventListener(
    'keyup',
    (e) => {
      if (!e.shiftKey) hide();
    },
    { signal },
  );
  window.addEventListener('blur', hide, { signal });
  canvas.addEventListener('pointerleave', hide, { signal });
  audience.addEventListener('resize', hide, { signal });
  video.addEventListener('resize', hide, { signal });
  video.addEventListener(
    'dblclick',
    () => {
      if (doc.fullscreenElement) void doc.exitFullscreen().catch(() => {});
      else void doc.documentElement.requestFullscreen?.().catch(() => {});
    },
    { signal },
  );
  audience.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && !doc.fullscreenElement) close();
    },
    { signal },
  );
  audience.addEventListener('pagehide', () => stop(undefined, false), { signal });
  window.addEventListener('pagehide', close, { signal });
  canvas.addEventListener('webglcontextlost', failed, { signal });
  video.addEventListener('error', failed, { signal });
  const [track] = stream.getVideoTracks();
  if (!track) {
    stream.getTracks().forEach((t) => t.stop());
    events.abort();
    throw new Error('No video track');
  }
  track.addEventListener('ended', failed, { signal });
  const timeout = window.setTimeout(failed, 12000);
  video.addEventListener('playing', () => window.clearTimeout(timeout), { signal, once: true });
  try {
    video.srcObject = stream;
    void video.play().catch(failed);
  } catch (error) {
    close();
    throw error;
  }
  return close;
}

export function useProjector() {
  const stop = useRef<() => void>(undefined);
  const [active, setActive] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => () => stop.current?.(), []);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  function toggle() {
    if (stop.current) return stop.current();
    const canvas = document.querySelector<HTMLCanvasElement>('[data-solar-canvas] canvas');
    if (!canvas) return;
    const audience = window.open('', '_blank', 'popup,width=1024,height=640');
    if (!audience) return setNotice('Allow pop-ups to open the audience window.');
    try {
      stop.current = present(canvas, audience, (failure) => {
        stop.current = undefined;
        setActive(false);
        setNotice(failure ?? '');
      });
      setActive(true);
      setNotice('Shift + move to point · Double-click the audience view for full screen');
    } catch {
      audience.close();
      setNotice('This browser could not open the audience view.');
    }
  }
  return { active, notice, toggle };
}
