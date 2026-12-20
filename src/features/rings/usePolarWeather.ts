import { useRef, useState } from 'react';
import { type ClipControl } from '../../voice/ObservationClip';
import { coronagraphRequest, type ClipStatus } from '../../voice/coronagraph';
import { hexagonBrief, hexagonDetail, showHexagon } from './hexagon';

export function usePolarWeather() {
  const [visible, show] = useState(() => {
    const query = new URLSearchParams(location.search);
    return !query.has('atlas') && query.get('observation') === 'hexagon';
  });
  const control = useRef<ClipControl>(null);
  const [status, report] = useState<ClipStatus>('loading');
  const [detail, zoom] = useState(false);
  function open() {
    report('loading');
    zoom(false);
    show(true);
  }
  function close() {
    show(false);
    const url = new URL(location.href);
    if (url.searchParams.get('observation') === 'hexagon') {
      url.searchParams.delete('observation');
      history.replaceState(history.state, '', url);
    }
  }
  function follow(message: string) {
    const crop = hexagonDetail(message);
    if (crop !== undefined) {
      zoom(crop);
      return hexagonBrief(status, crop);
    }
    const action = showHexagon(message) ? 'replay' : coronagraphRequest(message, true, true);
    if (!action || action === 'open') return;
    if (action === 'back') {
      close();
      return 'Closed the polar sequence.';
    }
    control.current?.run(action);
    return 'Requested ' + action + ' for the Saturn sequence. Wait for playback confirmation.';
  }
  return {
    visible,
    open,
    close,
    follow,
    brief: visible ? hexagonBrief(status, detail) : undefined,
    props: { control, back: close, report, polar: { detail, zoom } },
  };
}
