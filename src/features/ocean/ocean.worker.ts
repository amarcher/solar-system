import type { Sea } from './dive';
import { oceanData } from './prepare';

self.onmessage = ({ data: body }: MessageEvent<Sea>) => {
  const data = oceanData(body);
  self.postMessage(data, {
    transfer: [data.positions.buffer, data.normals.buffer, data.indices.buffer] as ArrayBuffer[],
  });
};
