import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { WorldHold } from './worldHold';
import {coverPath} from './sceneClips';
import { nearby } from './worldShortcuts';

type Peek = { x: number; y: number; id: string };

export function WorldPeek({
  children,
  scope,
  open,
}: {
  children: ReactNode;
  scope?: string;
  open: (id: string) => void;
}) {
  const [peek, setPeek] = useState<Peek>();
  const cancel = useRef<() => void>(undefined);
  useLayoutEffect(() => () => cancel.current?.(), [scope]);

  function begin(id: string, event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0 || !nearby[id]) return;
    cancel.current?.();
    const { clientX: x, clientY: y, pointerId } = event;
    const listeners = new AbortController();
    const options = { capture: true, signal: listeners.signal };
    let ready = false;
    const timer = window.setTimeout(() => {
      ready = true;
      setPeek({ id, x, y });
    }, 420);
    const stop = () => {
      clearTimeout(timer);
      listeners.abort();
      cancel.current = undefined;
      if (ready) setPeek(undefined);
    };
    cancel.current = stop;
    const moved = (e: PointerEvent) =>
      e.pointerId !== pointerId || Math.hypot(e.clientX - x, e.clientY - y) > 7;
    window.addEventListener(
      'pointermove',
      (e) => {
        if (moved(e)) stop();
      },
      options,
    );
    window.addEventListener('pointerdown', stop, options);
    window.addEventListener('pointercancel', stop, options);
    window.addEventListener('contextmenu', (e) => e.preventDefault(), options);
    window.addEventListener('blur', stop, options);
    window.addEventListener('keydown', stop, options);
    window.addEventListener(
      'pointerup',
      (e) => {
        stop();
        if (!ready || moved(e) || document.querySelector('dialog[open]')) return;
        // Consume only the compatibility click from this release. A new
        // pointer gesture (or keyboard activation) must work immediately.
        const release = new AbortController();
        const once = { capture: true, signal: release.signal, once: true };
        window.addEventListener(
          'click',
          (click) => {
            if (click.detail) {
              click.preventDefault();
              click.stopPropagation();
            }
          },
          once,
        );
        window.addEventListener('pointerdown', () => release.abort(), once);
        window.setTimeout(() => release.abort(), 450);
        open(id);
      },
      options,
    );
  }

  return (
    <WorldHold.Provider value={scope ? begin : undefined}>
      {children}
      {peek && (
        <div
          className="world-peek"
          aria-hidden="true"
          style={{
            left: Math.max(98, Math.min(innerWidth - 98, peek.x)),
            top: peek.y < 116 ? peek.y + 70 : peek.y - 78,
          }}
        >
          {nearby[peek.id].slice(0, 3).map((id) => (
            <img key={id} src={'/scenes/' + coverPath(id)} alt="" />
          ))}
        </div>
      )}
    </WorldHold.Provider>
  );
}
