import { useRef, useState } from 'react';
import { type ClipControl } from './ObservationClip';
import { coronagraphRequest, type ClipStatus } from './coronagraph';
import { hexagonBrief, hexagonDetail, showHexagon } from '../features/rings/hexagon';
import { galeAnswer, galeBrief, galeDetail, showGale } from '../features/curiosity/sunset';

export function usePlanetSequence() {
  const [subject, show] = useState(() => {
    const query = new URLSearchParams(location.search);
    const id = query.get('observation');
    return !query.has('atlas') && (id === 'hexagon' || id === 'gale-sunset') ? id : undefined;
  });
  const control = useRef<ClipControl>(null);
  const [status, report] = useState<ClipStatus>('loading');
  const [detail, zoom] = useState(false);
  const mars = subject === 'gale-sunset';
  const describe = mars ? galeBrief : hexagonBrief;
  function open(id: 'hexagon' | 'gale-sunset' = 'hexagon') {
    report('loading');
    zoom(false);
    show(id);
  }
  function close() {
    show(undefined);
    const url = new URL(location.href);
    if (url.searchParams.get('observation') === subject) {
      url.searchParams.delete('observation');
      history.replaceState(history.state, '', url);
    }
  }
  function follow(message: string) {
    const answer = mars && galeAnswer(message);
    if (answer) return 'Answer in place. ' + answer;
    const crop = mars ? galeDetail(message) : hexagonDetail(message);
    if (crop !== undefined) {
      zoom(crop);
      return describe(status, crop);
    }
    const action = (mars ? showGale(message) : showHexagon(message))
      ? 'replay'
      : coronagraphRequest(message, true, true);
    if (!action || action === 'open') return;
    if (action === 'back') {
      close();
      return 'Closed the sequence.';
    }
    control.current?.run(action);
    return 'Requested ' + action + ' for the sequence. Wait for playback confirmation.';
  }
  return {
    visible: !!subject,
    open,
    close,
    follow,
    brief: subject ? describe(status, detail) : undefined,
    props: { control, back: close, report, sequence: { mars, detail, zoom } },
  };
}
