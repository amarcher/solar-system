import { useEffect, useState } from 'react';
import CoastWorker from './coast.worker?worker&inline';
import { acceptCoastline, coastReady, photographic, prepareInSlices } from './kraken';

// One transferable field for flight clearance, link validation and both eyes.
// A warmup may overlap a link or be remounted by Strict Mode. Finish the
// bounded job even if its first consumer leaves. No worker survives a timeout.
let pending: Promise<void> | undefined;
export function prepareCoast() {
  if (pending) return pending;
  if (!photographic || coastReady()) return Promise.resolve();
  pending = new Promise<void>((resolve) => {
    let worker: Worker;
    try {
      worker = new CoastWorker({ name: 'kraken-coast' });
    } catch {
      resolve();
      return;
    }
    const finish = () => {
      clearTimeout(deadline);
      worker.terminate();
      resolve();
    };
    const deadline = setTimeout(finish, 4000);
    worker.onmessage = ({ data }) => {
      if (acceptCoastline(data)) performance.mark('kraken-coast-ready');
      finish();
    };
    worker.onerror = (event) => {
      event.preventDefault();
      finish();
    };
    worker.onmessageerror = finish;
  })
    .then(async () => {
      if (!coastReady()) {
        await prepareInSlices();
        performance.mark('kraken-coast-fallback');
      }
    })
    .finally(() => {
      pending = undefined;
    });
  return pending;
}

// Wait for either method to publish the complete field.
// Never substitute a zero elevation or drop the height check for a shared site.
export function useCoast(required: boolean) {
  const [settled, setSettled] = useState(() => !photographic || coastReady());
  useEffect(() => {
    if (!required || settled) return;
    let active = true;
    void prepareCoast().then(() => {
      if (active) setSettled(true);
    });
    return () => {
      active = false;
    };
  }, [required, settled]);
  return !required || settled;
}
