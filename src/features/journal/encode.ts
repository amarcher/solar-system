import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, canEncodeVideo } from 'mediabunny';
import { credit } from './photoCredit';

export const fps = 30;

export async function encode(
  canvas: HTMLCanvasElement,
  title: string,
  path: string,
  seconds: number,
  motion: string,
  draw: (time: number) => Promise<void>,
  signal: AbortSignal,
) {
  const { width, height } = canvas;
  const bitrate = 12_000_000;
  if (!(await canEncodeVideo('avc', { width, height, bitrate, frameRate: fps })))
    throw new Error('Unsupported encoder');
  signal.throwIfAborted();
  const output = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec: 'avc', bitrate });
  output.addVideoTrack(source, { frameRate: fps });
  output.setMetadataTags({
    title,
    comment: [credit(path), motion, location.origin + path].join(' · '),
  });
  try {
    await output.start();
    for (let frame = 0; frame < seconds * fps; frame++) {
      signal.throwIfAborted();
      await draw(frame / fps);
      signal.throwIfAborted();
      // Backpressure slows export, never the simulation or the encoded timeline.
      await source.add(frame / fps, 1 / fps);
    }
    await output.finalize();
    return new Blob([output.target.buffer!], { type: 'video/mp4' });
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  }
}
