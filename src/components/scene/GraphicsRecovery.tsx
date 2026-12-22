import { useFrame, useThree } from '@react-three/fiber';
import type { WebGLRenderer } from 'three';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import './GraphicsRecovery.css';

export type GraphicsState = 'ready' | 'lost' | 'restoring';

// Fiber can resize the drawing buffer from a ResizeObserver or a quality
// change, after the current frame has rendered. WebKit can present the
// cleared canvas before the next frame. Keep the last image scaled to
// the container and commit the latest buffer size just before drawing.
// Three also calls setSize internally when the pixel ratio changes.
function deferResize(gl: WebGLRenderer, flush: { current: (() => void) | null }) {
  const resize = gl.setSize;
  gl.setSize = (width, height, updateStyle = true) => {
    if (gl.xr.isPresenting) return resize.call(gl, width, height, updateStyle);
    if (updateStyle) {
      gl.domElement.style.width = width + 'px';
      gl.domElement.style.height = height + 'px';
    }
    flush.current = () => resize.call(gl, width, height, false);
  };
  return () => {
    gl.setSize = resize;
    flush.current = null;
  };
}

function useFrameResize() {
  const gl = useThree(state => state.gl);
  const flush = useRef<(() => void) | null>(null);
  useLayoutEffect(() => deferResize(gl, flush), [gl]);
  useFrame(() => {
    const resize = flush.current;
    flush.current = null;
    resize?.();
  }, -Infinity);
}

// Listen on the main canvas only. A thumbnail or a map can have its own
// WebGL context, and the renderer installs its restoration handler first.
export function GraphicsRecovery({ change }: { change: (state: GraphicsState) => void }) {
  useFrameResize();
  const gl = useThree(state => state.gl);
  useLayoutEffect(() => {
    const canvas = gl.domElement;
    const lost = (event: Event) => {
      event.preventDefault();
      // The compositor can present the cleared buffer before a batched
      // update. Commit the cover in the loss event itself.
      flushSync(() => change('lost'));
    };
    const restored = () => change('restoring');
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    if (gl.getContext().isContextLost()) change('lost');
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
    };
  }, [gl, change]);
  return null;
}

// Mount with the rebuilt effects. Wait through their first render and the
// later local terrain passes before exposing the canvas again.
export function AfterFirstFrame({ ready }: { ready: () => void }) {
  const pending = useRef(0);
  useFrame(({ gl }) => {
    if (pending.current) return;
    pending.current = requestAnimationFrame(() => {
      if (!gl.getContext().isContextLost()) ready();
    });
  });
  useLayoutEffect(() => () => {
    cancelAnimationFrame(pending.current);
    pending.current = 0;
  }, []);
  return null;
}

export function RecoveryCover({ titan }: { titan?: 'kraken' | 'titan' }) {
  const [retry, setRetry] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setRetry(true), 8000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="graphics-recovery" data-titan-entry={titan}>
      <div role="status" aria-label="Restoring graphics" />
      {retry && <button onClick={() => location.reload()}>Reload Space Explorer</button>}
    </div>
  );
}
