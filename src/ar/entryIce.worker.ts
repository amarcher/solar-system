import { entryIce } from '../features/pilot/entryIce';

self.onmessage = ({ data: radius }: MessageEvent<number>) => {
  const patches = entryIce(radius);
  const transfer = patches.flatMap(patch => [patch.base, patch.fine].flatMap(g =>
    [g.indices.buffer, ...g.attributes.map(a => a.array.buffer)]));
  self.postMessage(patches, { transfer: transfer as ArrayBuffer[] });
};
