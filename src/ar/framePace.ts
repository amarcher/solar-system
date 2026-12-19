// Measure delivered application frames, including stalls while visible.
// A loss of focus may begin and end between two XR callbacks.
export function framePace(name: string, limit: number) {
  let seconds = 0, count = 0, worst = 0, slow = 0, reports = 0;
  let interrupted = true;
  return {
    interrupt() {
      interrupted = true;
    },
    sample(delta: number, visible: boolean, rate?: number) {
      if (!name || reports >= limit) return;
      if (!visible || interrupted) {
        interrupted = !visible;
        seconds = count = worst = slow = 0;
        return;
      }
      seconds += delta;
      count++;
      worst = Math.max(worst, delta);
      if (delta > .05) slow++;
      if (seconds < 5) return;
      reports++;
      const fps = Math.round(count / seconds);
      const result = name + ' ' + fps + ' fps' + (rate ? ' at ' + rate + ' Hz' : '') +
        ', slowest ' + Math.round(worst * 1000) + ' ms, ' + slow + ' over 50 ms';
      seconds = count = worst = slow = 0;
      return result;
    },
  };
}
