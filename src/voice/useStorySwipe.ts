import { useLayoutEffect, useRef, type PointerEvent } from 'react';

// The story surface contains links and buttons. Capture only after a
// horizontal drag is clear. Vertical panning and pinch stay with the browser.
export function useStorySwipe(link: string | undefined, step: (delta: number) => void) {
  const surface = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointer: number; x: number; y: number; sliding: boolean } | undefined>(undefined);
  const suppress = useRef(false);
  const arrival = useRef(0);

  useLayoutEffect(() => {
    const el = surface.current;
    drag.current = undefined;
    if (!el) return;
    el.style.removeProperty('transform');
    const dialog = el.closest('dialog');
    if (dialog) dialog.scrollTop = 0;
    if (arrival.current && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.animate(
        [{ transform: 'translateX(' + arrival.current + 'px)', opacity: 0.6 }, { transform: 'none', opacity: 1 }],
        { duration: 170, easing: 'ease-out' },
      );
    }
    arrival.current = 0;
  }, [link]);

  function finish(e: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || e.pointerId !== start.pointer) return;
    drag.current = undefined;
    if (!start.sliding) return;
    const el = e.currentTarget;
    el.style.removeProperty('transform');
    const dx = e.clientX - start.x;
    if (e.type !== 'pointerup' || Math.abs(dx) < Math.min(62, el.clientWidth * 0.17)) return;
    const delta = dx < 0 ? 1 : -1;
    arrival.current = delta * 35;
    step(delta);
  }

  return {
    ref: surface,
    onPointerDownCapture(e: PointerEvent<HTMLDivElement>) {
      if (!e.isPrimary) {
        drag.current = undefined;
        e.currentTarget.style.removeProperty('transform');
        suppress.current = true;
        return;
      }
      suppress.current = false;
      if (!link || e.button !== 0) return;
      drag.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, sliding: false };
    },
    onPointerMoveCapture(e: PointerEvent<HTMLDivElement>) {
      const start = drag.current;
      if (!start || e.pointerId !== start.pointer) return;
      const dx = e.clientX - start.x;
      if (!start.sliding) {
        const dy = e.clientY - start.y;
        if (Math.hypot(dx, dy) < 10) return;
        if (Math.abs(dx) < Math.abs(dy) * 1.35) {
          drag.current = undefined;
          return;
        }
        start.sliding = suppress.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
        e.currentTarget.style.transform = 'translateX(' + 38 * Math.tanh(dx / 90) + 'px)';
    },
    onPointerUpCapture: finish,
    onPointerCancelCapture: finish,
    onClickCapture(e: React.MouseEvent) {
      if (suppress.current && e.detail !== 0) {
        e.preventDefault();
        e.stopPropagation();
      }
      suppress.current = false;
    },
    onDragStart(e: React.DragEvent) {
      if (link) e.preventDefault();
    },
  };
}
