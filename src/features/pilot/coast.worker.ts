import { coastline } from './kraken';

const field = coastline();
self.postMessage(field, { transfer: [field.buffer] });
