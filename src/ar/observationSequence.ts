import { SRGBColorSpace, VideoTexture } from 'three';
import { betaReport, type ClipStatus, type CoronagraphAction } from '../voice/coronagraph';

export const coronagraph = {
  instrument: 'coronagraph',
  fps: 30,
  end: 239,
  src: '/scenes/beta-carinae.mp4',
  label: 'Beta Carinae · Roman',
  credit: 'NASA, JPL, Caltech/IPAC, STScI · Processing by Garreth Ruane, Joon Seo and Robert Hurt',
  source: betaReport.link,
} as const;

// Keep decoded frames in a single texture shared by both eyes. Only
// transport changes go to React and Stella, never individual frames.
export class ObservationSequence {
  private readonly clip: { src: string; fps: number; end: number };
  constructor(clip: { src: string; fps: number; end: number }) {
    this.clip = clip;
  }
  private video?: HTMLVideoElement;
  attach(show: (texture: VideoTexture) => void, report: (status: ClipStatus) => void) {
    const video = (this.video = document.createElement('video'));
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    const texture = new VideoTexture(video);
    texture.colorSpace = SRGBColorSpace;
    let last: ClipStatus | undefined;
    const status = () => {
      if (this.video !== video || video.seeking || video.error) return;
      const next = !video.paused
        ? 'playing'
        : video.currentTime < 1 / this.clip.fps
          ? 'first'
          : video.currentTime >= this.clip.end / this.clip.fps
            ? 'last'
            : 'paused';
      if (next !== last) report(next);
      last = next;
    };
    video.onloadeddata = () => {
      if (this.video !== video) return;
      show(texture);
      status();
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.run('play');
    };
    video.onplaying = video.onended = video.onpause = status;
    video.onseeked = () => {
      texture.needsUpdate = true;
      status();
    };
    video.onerror = () => {
      if (this.video === video) report('failed');
    };
    video.src = this.clip.src;
    return () => {
      this.video = undefined;
      video.onplaying =
        video.onended =
        video.onpause =
        video.onloadeddata =
        video.onerror =
        video.onseeked =
          null;
      video.pause();
      video.removeAttribute('src');
      video.load();
      texture.dispose();
    };
  }
  seek(fraction: number) {
    const v = this.video;
    if (!v || !Number.isFinite(v.duration)) return;
    v.pause();
    // Request the middle of each frame to avoid rounding into the previous one.
    const target = (0.5 + Math.round(this.clip.end * Math.max(0, Math.min(1, fraction)))) / this.clip.fps;
    if (Math.abs(v.currentTime - target) > 0.00001) v.currentTime = target;
  }
  run(action: CoronagraphAction | 'toggle') {
    const v = this.video;
    if (!v || v.error) return;
    if (action === 'first' || action === 'last') return this.seek(action === 'first' ? 0 : 1);
    if (action === 'pause' || (action === 'toggle' && !v.paused)) return v.pause();
    if (action === 'replay' || v.currentTime >= this.clip.end / this.clip.fps) v.currentTime = 0;
    void v.play().catch(() => {
      /* Playback may require a controller press. */
    });
  }
}
