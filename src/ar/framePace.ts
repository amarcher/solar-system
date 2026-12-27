// XR callback intervals, not compositor drops. Visibility changes can occur
// entirely between callbacks. Never count a suspended headset as a long frame.
export function framePace(name: string, limit?: number) {
  let seconds = 0, count = 0, worst = 0, slow = 0, reports = 0;
  let interrupted = true;
  let refresh: number | undefined;
  let late = 0;
  function reset() {
    seconds = count = worst = slow = late = 0;
  }
  return {
    interrupt() {
      interrupted = true;
    },
    sample(delta: number, visible: boolean, rate?: number) {
      if (!name || (limit !== undefined && reports >= limit)) return;
      if (!visible || interrupted || rate !== refresh) {
        interrupted = !visible;
        refresh = rate;
        reset();
        return;
      }
      // The Quest can suspend callbacks without sending visibilitychange.
      // Preserve the gap independently, including a possible real stall,
      // instead of reporting 0 fps for an entire window with no samples.
      if (delta >= 5) {
        reset();
        return name + ' XR callback gap ' + Math.round(delta * 1000) + ' ms';
      }
      seconds += delta;
      count++;
      worst = Math.max(worst, delta);
      if (delta > .05) slow++;
      if (rate && delta * rate > 1.5) late++;
      // Launch has a fixed number of 5 s samples. Stay with a landscape
      // after its first two samples, reducing writes during steady flight.
      // A visible hitch brings the next report forward, at most once per 5 s.
      if (seconds < 5 || (limit === undefined && reports >= 2 && !slow && seconds < 20)) return;
      reports++;
      const fps = Math.round(count / seconds);
      const result = name + ' ' + fps + ' fps' + (rate ? ' at ' + rate + ' Hz' : '') +
        ', slowest ' + Math.round(worst * 1000) + ' ms, ' + slow + ' over 50 ms' +
        (rate ? ', ' + late + ' over 1.5 refresh intervals' : '') +
        ', ' + count + ' frames in ' + seconds.toFixed(1) + ' s';
      reset();
      return result;
    },
  };
}
