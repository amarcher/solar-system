import { useFrame, useThree } from '@react-three/fiber';
import type { WebGLRenderer } from 'three';
import { useLayoutEffect, useRef } from 'react';

// Fiber can resize the drawing buffer from a ResizeObserver or a quality
// change, after the current frame has rendered. WebKit can present the
// cleared canvas before the next frame. Keep the last image scaled to
// the container and commit the latest buffer size just before drawing.
// Three also calls setSize internally when the pixel ratio changes.
function deferResize(gl: WebGLRenderer, flush: { current: (() => void) | null }) {
  const resize = gl.setSize;
  gl.setSize = (width, height, updateStyle = true) => {
    // Three sizes the stereo framebuffer before isPresenting turns true.
    // Never defer it or let a queued preview size overwrite it on the first XR draw.
    if (gl.xr.getSession() || gl.xr.isPresenting) {
      flush.current = null;
      return resize.call(gl, width, height, updateStyle);
    }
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

export function useFrameResize() {
  const gl = useThree(state => state.gl);
  const flush = useRef<(() => void) | null>(null);
  useLayoutEffect(() => deferResize(gl, flush), [gl]);
  useFrame(() => {
    const resize = flush.current;
    flush.current = null;
    resize?.();
  }, -Infinity);
}
