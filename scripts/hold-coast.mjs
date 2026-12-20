// Playwright init script. Hold the real worker result until the visitor
// has chosen to wait, leave, or move on to a different destination.
export function holdCoast() {
  const Original = Worker;
  window.Worker = class extends Original {
    constructor(url, options) {
      super(url, options);
      if (options?.name !== 'kraken-coast') return;
      this.addEventListener('message', event => {
        event.stopImmediatePropagation();
        window.releaseShore = () => this.onmessage(event);
      });
    }
  };
}
