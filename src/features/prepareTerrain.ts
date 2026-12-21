// Lazy chunks are included in the installed room's offline manifest. Inline
// their workers because an independent worker script can bypass that cache.
export function prepareTerrain<T>(
  module: Promise<{ default: new (options: WorkerOptions) => Worker }>,
  name: string,
  input: string | number,
  receive: (data: T) => void,
) {
  let worker: Worker | undefined;
  let stopped = false;
  function stop() {
    stopped = true;
    clearTimeout(timer);
    if (worker) {
      worker.onmessage = null;
      worker.terminate();
    }
  }
  const timer = setTimeout(stop, 6000);
  void module
    .then(({ default: TerrainWorker }) => {
      if (stopped) return;
      worker = new TerrainWorker({ name });
      worker.onmessage = ({ data }: MessageEvent<T>) => {
        if (stopped) return;
        stop();
        receive(data);
      };
      worker.onmessageerror = stop;
      worker.onerror = (e) => {
        e.preventDefault();
        stop();
      };
      worker.postMessage(input);
    })
    .catch(stop);
  return stop;
}
