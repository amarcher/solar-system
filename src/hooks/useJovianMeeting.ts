import { useEffect, useState } from 'react';
import { useAstronomy } from '../astronomy/useAstronomy';
import {
  meetingRequest,
  meetingDistance,
  nextMeeting,
  pairNames,
  thirdLongitude,
  thirdMoon,
  type Pair,
} from '../astronomy/jovianMeetings';
import { useReducedMotion } from './useReducedMotion';

function describeThird(pair: Pair, time: number) {
  const angle = thirdLongitude(pair, time);
  const degrees = Math.round(Math.abs(angle));
  const location = degrees >= 175 ? 'nearly opposite Europa' : angle > 0 ? 'ahead of Europa' : 'behind Europa';
  return thirdMoon[pair] + ' is ' + location + ' by orbital longitude (' + degrees + '° apart around Jupiter).';
}

const speed = 3600;
type Event = { pair: Pair; time: number; revision: number; restore: () => void };

export function useJovianMeeting(enabled: boolean) {
  const { engineReady, timeRef, rate, dateRevision, setRate, setDate, saveClock } = useAstronomy();
  const reduced = useReducedMotion();
  const [event, setEvent] = useState<Event>();
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (!event) return;
    let frame: number;
    function step(current: Event) {
      if (!enabled || dateRevision !== current.revision || (rate !== speed && rate !== 0)) {
        if (!enabled && rate === speed && current.revision === dateRevision) setRate(0);
        setEvent(undefined);
        return;
      }
      if (rate === 0) return;
      if (timeRef.current < current.time) {
        frame = requestAnimationFrame(() => step(current));
        return;
      }
      setDate(new Date(current.time));
      setRate(0);
      setEvent({ ...current, revision: current.revision + 1 });
    }
    frame = requestAnimationFrame(() => step(event));
    return () => cancelAnimationFrame(frame);
  }, [enabled, event, dateRevision, rate, setDate, setRate, timeRef]);

  function restore() {
    if (!event) return;
    event.restore();
    setEvent(undefined);
    setNotice('');
    return 'Restored the previous Orrery time and speed.';
  }
  function request(pair: Pair, play: boolean, onPlay?: () => void) {
    if (!engineReady) return 'The Orrery is loading.';
    const start = play && event?.pair === pair ? Math.max(timeRef.current, event.time) : timeRef.current;
    const time = nextMeeting(pair, start);
    if (time === undefined) {
      const unavailable = 'No alignment found in the next ten days.';
      if (play) setNotice(unavailable);
      return unavailable;
    }
    const date = new Date(time).toISOString().slice(0, 16).replace('T', ' ');
    const answer =
      pairNames[pair] +
      ' reach the same longitude around Jupiter near ' +
      date +
      ' UTC. Their centers are still about ' +
      (Math.round(meetingDistance(pair, time) / 1000) * 1000).toLocaleString('en-US') +
      ' km apart then. At that alignment, ' + describeThird(pair, time) + ' This is an estimate in Jupiter’s equatorial plane. It does not mean they overlap in Earth’s sky.';
    if (!play)
      return (
        answer + ' Keep the clock unchanged. Offer “show me the next ' + pairNames[pair] + ' alignment”.'
      );
    setNotice('');
    onPlay?.();
    setEvent({ time, pair, revision: dateRevision + 1, restore: event?.restore ?? saveClock() });
    setDate(new Date(reduced ? time : Math.max(timeRef.current, time - 8 * 3600000)));
    setRate(reduced ? 0 : speed);
    return (
      (reduced
        ? 'Paused at the alignment. '
        : 'Playing the approach at one hour per second, then pausing. ') +
      answer +
      ' The violet spoke tracks ' + thirdMoon[pair] + '. ' +
      (pair === 'inner'
        ? 'Offer “show me the next one” to see Ganymede switch sides. '
        : 'Point out Io across Jupiter. ') +
      'Io makes four circuits while Europa makes two and Ganymede makes one. Repeated tugs help keep the orbits slightly oval. Jupiter’s changing pull flexes Io and heats its interior. Offer “restore my time”.'
    );
  }
  function answer(message: string) {
    if (
      enabled &&
      event &&
      /^(?:how far apart are they|how far apart are (?:the|these) (?:two )?moons)(?: right now)?[?.!]?$/i.test(
        message.trim(),
      )
    ) {
      const distance = Math.round(meetingDistance(event.pair, timeRef.current) / 1000) * 1000;
      return (
        pairNames[event.pair] +
        ' are about ' +
        distance.toLocaleString('en-US') +
        ' km apart, center to center, at the current Orrery time. The gold ring marks the inner moon and cyan marks the outer one. The display compresses distances.'
      );
    }
    const cue = meetingRequest(message, event?.pair);
    if (!enabled || !cue) return;
    if (cue.action === 'locate')
      return 'At the current Orrery time, ' + describeThird(cue.pair, timeRef.current) + ' Follow the violet spoke.';
    return cue.action === 'restore' ? restore() : request(cue.pair, cue.action === 'watch');
  }
  return {
    pair: enabled ? event?.pair : undefined,
    notice,
    answer,
    restore,
    watch: (pair: Pair, close: () => void) => request(pair, true, close),
    ready: engineReady,
  };
}
