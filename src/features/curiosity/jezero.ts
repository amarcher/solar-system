import { useEffect, useRef, useState } from 'react';

export const audioSource =
  'https://science.nasa.gov/resource/nasas-perseverance-rover-microphone-captures-sounds-from-mars/';
export const recording =
  'NASA/JPL-Caltech recorded these 18 seconds on Perseverance in Jezero Crater on February 20, 2021, years before this panorama. Filtering reduces rover noise so you can hear the wind. Listen for a gust about six seconds in.';
const tracks = ['filtered', 'original'] as const;
type Track = (typeof tracks)[number];
type Action = Track | 'gust' | 'stop' | 'replay' | 'explain';
export function listenRequest(message: string, playing: boolean): Action | undefined {
  const q = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:can|could|would) (?:we|i|you) )?(?:please )?/, '');
  if (
    /^(?:play|hear|listen to|let (?:me|us) hear) (?:the )?(?:martian wind|wind(?: on mars)?|sounds? of mars|mars audio|filtered (?:audio|wind|recording)|rover recording)$/.test(
      q,
    )
  )
    return 'filtered';
  if (
    /^(?:play|hear|switch to|let (?:me|us) hear) (?:the )?(?:original|unfiltered|raw)(?: audio| recording| sound| version)?$/.test(
      q,
    )
  )
    return 'original';
  if (/^(?:stop|mute|turn off) (?:the )?(?:mars |rover )?(?:wind|sound|audio|recording)$/.test(q)) return 'stop';
  if (/^(?:play|replay|find|jump to|skip to|hear|let me hear) (?:the )?(?:first |wind |strongest )?gust$/.test(q))
    return 'gust';
  if (playing) {
    if (
      /^(?:filter (?:out )?(?:the )?(?:rover|noise|rover noise)|switch to (?:the )?(?:filtered version|wind)|hide the rover noise)$/.test(
        q,
      )
    )
      return 'filtered';
    if (/^(?:play (?:it|that) again|replay|restart (?:it|the recording))$/.test(q)) return 'replay';
    if (
      /^(?:what (?:am i hearing|is that sound|is that noise)|is (?:this|that) real|when was (?:this|that) recorded)$/.test(
        q,
      )
    )
      return 'explain';
  }
}

export function envelope(data: Float32Array) {
  const count = 72;
  return Array.from({ length: count }, (_, i) => {
    let sum = 0;
    const start = Math.floor((i * data.length) / count),
      end = Math.floor(((i + 1) * data.length) / count);
    for (let j = start; j < end; j++) sum += data[j] * data[j];
    return Math.max(2, Math.min(26, Math.round(60 * (sum / (end - start)) ** 0.25)));
  });
}

type Player = {
  ctx: AudioContext;
  abort: AbortController;
  track: Track;
  offset: number;
  ready?: {
    buffers: AudioBuffer[];
    mix: GainNode[];
    sources: AudioBufferSourceNode[];
    start: number;
  };
};
function blend(p: Player, when = p.ctx.currentTime) {
  p.ready?.mix.forEach((gain, i) => gain.gain.setTargetAtTime(tracks[i] === p.track ? 0.8 : 0, when, 0.012));
}

// One audio clock for both NASA tracks. Crossfade at the current sample
// without fetching again or restarting the gust.
export function useJezero(visit: object | undefined, session?: XRSession | null) {
  const player = useRef<Player | null>(null);
  const [state, setState] = useState<Track | 'off' | 'loading' | 'failed'>('off');
  function stop(failed = false) {
    const p = player.current;
    player.current = null;
    if (p) {
      p.abort.abort();
      void p.ctx.close().catch(() => {});
    }
    setState(failed ? 'failed' : 'off');
  }
  useEffect(() => {
    const hide = () => {
      if (document.hidden || (session && session.visibilityState !== 'visible')) stop();
    };
    document.addEventListener('visibilitychange', hide);
    session?.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      session?.removeEventListener('visibilitychange', hide);
      stop();
    };
  }, [visit, session]);
  function seek(position: number) {
    const p = player.current;
    if (!p?.ready) return;
    const { ctx, ready } = p;
    // Ramp down before moving the playhead to avoid a click at a waveform discontinuity.
    const when = ctx.currentTime + 0.012;
    for (const gain of ready.mix) {
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.002);
    }
    for (const s of ready.sources) {
      s.onended = null;
      s.stop(when);
    }
    blend(p, when);
    const offset = Math.min(0.995, Math.max(0, position)) * ready.buffers[0].duration;
    ready.start = when - offset;
    ready.sources = ready.buffers.map((buffer, i) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ready.mix[i]);
      source.start(when, offset);
      return source;
    });
    ready.sources[0].onended = () => {
      if (player.current === p) stop();
    };
  }
  async function start(track: Track, offset = 0) {
    if (!visit) return;
    if (player.current) {
      player.current.track = track;
      if (offset) player.current.offset = offset;
      if (player.current.ready) {
        if (offset) seek(offset);
        else blend(player.current);
        setState(track);
      }
      return;
    }
    let ctx: AudioContext;
    try {
      ctx = new AudioContext();
    } catch {
      stop(true);
      return;
    }
    const p: Player = { ctx, track, offset, abort: new AbortController() };
    player.current = p;
    setState('loading');
    const timeout = window.setTimeout(() => {
      if (player.current === p) stop(true);
    }, 10000);
    try {
      const [buffers] = await Promise.all([
        Promise.all(
          tracks.map(async (name) => {
            const res = await fetch('/audio/jezero/' + name + '.mp3', { signal: p.abort.signal });
            if (!res.ok) throw Error('Recording unavailable');
            return ctx.decodeAudioData(await res.arrayBuffer());
          }),
        ),
        ctx.resume(),
      ]);
      if (player.current !== p) return;
      const mix = tracks.map(() => {
        const gain = ctx.createGain();
        gain.gain.value = 0;
        gain.connect(ctx.destination);
        return gain;
      });
      p.ready = { buffers, mix, sources: [], start: 0 };
      seek(p.offset);
      setState(p.track);
    } catch {
      if (player.current === p) stop(true);
    } finally {
      clearTimeout(timeout);
    }
  }
  const playing = state === 'filtered' || state === 'original';
  const active = playing || state === 'loading';
  const label = active ? 'Stop Mars audio' : state === 'failed' ? 'Retry Mars audio' : 'Hear Martian wind';
  const brief =
    recording +
    ' ' +
    (playing
      ? (state === 'filtered'
          ? 'Playing filtered wind. Offer “play the original”.'
          : 'Playing original audio with rover noise. Offer “filter out the rover”.') +
        ' Let the visitor listen quietly. Say “stop the recording” to end.'
      : state === 'loading'
        ? 'Loading both recordings.'
        : state === 'failed'
          ? 'Audio unavailable. Tap the speaker to retry.'
          : 'Audio off. Offer “hear the wind on Mars” or “play the gust”.');
  return {
    state,
    playing,
    active,
    label,
    brief,
    seek,
    start,
    stop: () => stop(),
    toggle: () => (active ? stop() : void start('filtered')),
    progress() {
      const p = player.current;
      return p?.ready
        ? Math.max(0, Math.min(1, (p.ctx.currentTime - p.ready.start) / p.ready.buffers[0].duration))
        : 0;
    },
    buffer() {
      return player.current?.ready?.buffers[state === 'original' ? 1 : 0];
    },
    answer(message: string) {
      if (!visit) return;
      const action = listenRequest(message, playing);
      if (!action) return;
      if (action === 'explain') return brief;
      if (action === 'stop') {
        stop();
        return 'Mars audio stopped.';
      }
      if (action === 'replay') {
        seek(0);
        return 'Replaying the recording.';
      }
      if (action === 'gust') {
        void start('filtered', 5 / 18.018);
        return 'Requested filtered playback just before the first strong gust. ' + recording;
      }
      void start(action);
      return 'Requested ' + action + ' Mars audio. Wait for playback confirmation. ' + recording;
    },
  };
}
export type Jezero = ReturnType<typeof useJezero>;
