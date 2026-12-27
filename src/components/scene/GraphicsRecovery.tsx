import { useFrame, useThree } from '@react-three/fiber';
import { useFrameResize } from './useFrameResize';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import './GraphicsRecovery.css';

export type GraphicsState = 'ready' | 'lost' | 'restoring';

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
