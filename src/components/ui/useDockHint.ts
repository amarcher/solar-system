import {
  createContext,
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type MouseEvent,
  type FocusEvent,
} from 'react';

function action(target: EventTarget | null) {
  return target instanceof Element
    ? target.closest<HTMLButtonElement>('.overview__strip > button.app__toolbar-btn')
    : null;
}

export const ShortcutHint = createContext<{ label: string; selected?: string } | null>(null);

function shortcut(target: EventTarget | null) {
  return target instanceof Element ? target.closest<HTMLButtonElement>('[data-shortcut]') : null;
}

// A hold inspects the dock. Only release over an explicit scene shortcut
// can launch anything. The captured button must never receive the tap too.
export function useDockHint() {
  const [hint, show] = useState<HTMLButtonElement | null>(null);
  const [selected, select] = useState<string>();
  const timer = useRef(0);
  const press = useRef<{ id: number; x: number; y: number } | null>(null);
  const inspecting = useRef(false);
  const hide = useCallback(() => {
    window.clearTimeout(timer.current);
    select(undefined);
    show(null);
  }, []);
  const finish = useCallback(() => {
    press.current = null;
    hide();
  }, [hide]);
  useEffect(() => {
    window.addEventListener('blur', finish);
    return () => {
      window.removeEventListener('blur', finish);
      window.clearTimeout(timer.current);
    };
  }, [finish]);
  useEffect(() => {
    if (!hint) return;
    hint.setAttribute('data-hinting', '');
    return () => hint.removeAttribute('data-hinting');
  }, [hint]);
  const events = {
    onPointerDownCapture(e: PointerEvent) {
      if (!e.isPrimary) {
        finish();
        return;
      }
      if (shortcut(e.target)) {
        e.preventDefault();
        return;
      }
      finish();
      inspecting.current = false;
      const button = action(e.target);
      if (!button || e.pointerType === 'mouse' || e.button !== 0) return;
      button.setPointerCapture(e.pointerId);
      press.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      timer.current = window.setTimeout(() => {
        inspecting.current = true;
        show(button);
      }, 410);
    },
    onPointerMove(e: PointerEvent) {
      const start = press.current;
      if (start?.id !== e.pointerId) return;
      if (!inspecting.current && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 12) return;
      window.clearTimeout(timer.current);
      inspecting.current = true;
      const over = document.elementFromPoint(e.clientX, e.clientY);
      select(shortcut(over)?.dataset.shortcut);
      const button = action(over);
      // A diagonal slide to the far image can graze another dock button.
      if (hint?.dataset.previews && e.clientY < start.y - 9) return;
      show(button);
    },
    onPointerUpCapture(e: PointerEvent) {
      if (press.current?.id !== e.pointerId) return;
      const item = shortcut(document.elementFromPoint(e.clientX, e.clientY));
      if (inspecting.current && item && e.currentTarget.contains(item)) item.click();
      finish();
    },
    onLostPointerCapture(e: PointerEvent) {
      if (press.current?.id === e.pointerId) finish();
    },
    onPointerCancelCapture(e: PointerEvent) {
      if (press.current?.id === e.pointerId) finish();
    },
    onContextMenu(e: MouseEvent) {
      if (action(e.target)) e.preventDefault();
    },
    onClickCapture(e: MouseEvent) {
      if (inspecting.current && e.detail && action(e.target)) {
        e.preventDefault();
        e.stopPropagation();
      }
      // A synthetic shortcut click precedes the captured pointer's native click.
      if (shortcut(e.target)) return;
      inspecting.current = false;
      hide();
    },
    onPointerOver(e: PointerEvent) {
      if (e.pointerType !== 'mouse' || e.buttons || press.current) return;
      if (e.target instanceof Element && e.target.closest('.overview__shortcuts')) {
        window.clearTimeout(timer.current);
        select(shortcut(e.target)?.dataset.shortcut);
        return;
      }
      const button = action(e.target);
      if (button && button !== action(e.relatedTarget)) {
        // A diagonal path to a distant preview can cross another dock
        // action. Give the pointer time to reach the preview strip.
        if (hint?.dataset.previews) {
          window.clearTimeout(timer.current);
          if (button !== hint) timer.current = window.setTimeout(hide, 300);
          return;
        }
        hide();
        if (button.dataset.previews) timer.current = window.setTimeout(() => show(button), 430);
      }
    },
    onPointerOut(e: PointerEvent) {
      if (e.pointerType !== 'mouse') return;
      if (e.relatedTarget instanceof Element && e.relatedTarget.closest('.overview__shortcuts')) return;
      if (e.target instanceof Element && e.target.closest('.overview__shortcuts')) hide();
      else if (action(e.target) !== action(e.relatedTarget)) {
        if (hint?.dataset.previews) {
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(hide, 300);
        }
        else hide();
      }
    },
    onFocus(e: FocusEvent) {
      if (!shortcut(e.target) && e.target.matches(':focus-visible') && !press.current) show(action(e.target));
    },
    onBlur(e: FocusEvent) {
      if (!shortcut(e.relatedTarget)) hide();
    },
  };
  return { events, hint, selected, hide };
}
