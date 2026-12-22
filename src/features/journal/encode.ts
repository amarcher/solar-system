import {
  AudioBufferSource,
  canEncodeAudio,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  canEncodeVideo,
} from 'mediabunny';
import type { Camera } from 'three';
import type { ResonanceClock } from '../pilot/alignment';
import { credit } from './photoCredit';
import { tideScore } from '../pilot/tideSound';

export const fps = 30;
const sound = { sampleRate: 48000, numberOfChannels: 2, bitrate: 160000 };

export async function canScore() {
  return typeof OfflineAudioContext !== 'undefined' && (await canEncodeAudio('aac', sound));
}

// Offline time follows the encoded frames, including when the GPU or
// encoder falls behind. No output device, media streams or mic input.
function soundtrack(seconds: number) {
  // Reserve two video frames of silence for AAC end padding. Keep the
  // first sample at zero and the movie on the exact video duration.
  const end = seconds - 2 / fps;
  const ctx = new OfflineAudioContext(2, Math.round(end * sound.sampleRate), sound.sampleRate);
  const bus = ctx.createGain();
  bus.connect(ctx.destination);
  const play = tideScore(ctx, bus);
  bus.gain.setValueAtTime(0, 0);
  function cue(time: number, clock: ResonanceClock, camera: Camera, width: number, reveal: number) {
    if (time >= end) return;
    const envelope = Math.min(1, time / 0.12, (end - time) / 0.24);
    bus.gain.linearRampToValueAtTime(0.48 * reveal * envelope, time);
    play(clock, camera, width, undefined, time);
  }
  return {
    cue,
    render() {
      bus.gain.linearRampToValueAtTime(0, end);
      return ctx.startRendering();
    },
  };
}

export async function encode(
  canvas: HTMLCanvasElement,
  title: string,
  path: string,
  seconds: number,
  motion: string,
  draw: (time: number, cue?: ReturnType<typeof soundtrack>['cue']) => Promise<void>,
  signal: AbortSignal,
  scored = false,
) {
  const { width, height } = canvas;
  const bitrate = 12_000_000;
  if (!(await canEncodeVideo('avc', { width, height, bitrate, frameRate: fps })))
    throw new Error('Unsupported encoder');
  signal.throwIfAborted();
  const output = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec: 'avc', bitrate });
  output.addVideoTrack(source, { frameRate: fps });
  const music = scored ? soundtrack(seconds) : undefined;
  const audio = music && new AudioBufferSource({ codec: 'aac', bitrate: sound.bitrate });
  if (audio) output.addAudioTrack(audio);
  output.setMetadataTags({
    title,
    comment: [
      credit(path),
      motion,
      scored && 'Original stereo illustration of tidal flexing · synthesized tones',
      location.origin + path,
    ]
      .filter(Boolean)
      .join(' · '),
  });
  try {
    await output.start();
    for (let frame = 0; frame < seconds * fps; frame++) {
      signal.throwIfAborted();
      await draw(frame / fps, music?.cue);
      signal.throwIfAborted();
      // Backpressure slows export, never the simulation or the encoded timeline.
      await source.add(frame / fps, 1 / fps);
    }
    if (audio && music) {
      signal.throwIfAborted();
      const buffer = await music.render();
      signal.throwIfAborted();
      await audio.add(buffer);
      signal.throwIfAborted();
    }
    await output.finalize();
    return new Blob([output.target.buffer!], { type: 'video/mp4' });
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  }
}
