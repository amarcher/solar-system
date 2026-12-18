import { useEffect, useState } from 'react';

// Leave orientation tracking and camera gestures live while Sky's controls
// fade. A pointer down wakes the controls without consuming the gesture.
export function useSkyIdle(active: boolean) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!active) return;
    let timer: number;
    const rest = () => {
      if (
        document.querySelector(
          'dialog[open], .overview__strip > [aria-expanded="true"], .overview__hint, .moon-jump, .app :focus-visible, .app input:focus',
        ) ||
        (matchMedia('(hover:hover)').matches && document.querySelector('.app button:hover'))
      ) {
        timer = window.setTimeout(rest, 900);
        return;
      }
      setIdle(true);
    };
    const wake = () => {
      window.clearTimeout(timer);
      setIdle(false);
      timer = window.setTimeout(rest, 4000);
    };
    const events = ['pointerdown', 'pointermove', 'pointerup', 'keydown', 'focusin', 'wheel'] as const;
    for (const name of events) window.addEventListener(name, wake, true);
    wake();
    return () => {
      window.clearTimeout(timer);
      for (const name of events) window.removeEventListener(name, wake, true);
    };
  }, [active]);
  return active && idle;
}
