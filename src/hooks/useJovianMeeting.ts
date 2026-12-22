import {doubleCommand,doubleEclipse,readDouble,shadowCursor,shadowEnd,shadowIntro,shadowRate,shadowStart,shadowTime,type ShadowLaunch} from '../astronomy/doubleEclipse';
import { shadowCommand } from '../astronomy/jovianLight';
import { useLayoutEffect, useState, useRef } from 'react';
import { useAstronomy } from '../astronomy/useAstronomy';
import {
  approachTime, approachSeconds, readMeeting, resolveMeeting,
  relativePull,
  comparePull,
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
type Stop = 'alignment' | 'opposition';
type Event = {
  pair: Pair;
  time: number;
  revision: number;
  restore: () => void;
  comparison: ReturnType<typeof comparePull>;
  playback?: number;
  double?:boolean;
};

function pullReading(event: Event, time: number) {
  if (!event.comparison) return;
  const { far, ratio, opposition } = event.comparison;
  const now = relativePull(far,meetingDistance(event.pair, time)).ratio;
  const offer = time === opposition ? 'go back to that alignment' : 'show them on opposite sides';
  return pairNames[event.pair] + ' pull on each other ' +
    (time === opposition ? 'at the comparison baseline on opposite sides.' :
      'with ' + now.toFixed(1) + ' times their force at the preceding opposition.') +
    (time === event.time ? '' : ' At the selected alignment the factor is ' + ratio.toFixed(1) + '.') +
    ' Halving the distance quadruples the mutual force. Repeated tugs keep the orbits slightly oval. ' +
    'That lets Jupiter flex the moons as their distances change, generating heat inside. ' +
    'The factor measures force only. Do not use it as a heating or stretching ratio. Offer “compare their pull and tides” or “' + offer + '”.';
}

function tideReading(event: Event, time: number) {
  if (!event.comparison) return;
  const {ratio,gradient} = relativePull(event.comparison.far, meetingDistance(event.pair,time));
  return pairNames[event.pair]+' at the current Orrery time, compared with their preceding opposition. '+
    'Mutual force '+ratio.toFixed(1)+' times. Direct tidal gradient from one moon across the other '+gradient.toFixed(1)+' times. '+
    'Halve the separation and gravity gets four times stronger, but the difference in gravity across a moon grows eightfold. '+
    'Each factor uses its own baseline. Jupiter’s tide is separate. Neither number predicts bulge height or heat. Offer “play the full approach”.';
}

export function useJovianMeeting(enabled: boolean) {
  const { engineReady, timeRef, displayTime, rate, dateRevision, setRate, setDate, saveClock } = useAstronomy();
  const reduced = useReducedMotion();
  const [plot, setPlot] = useState<HTMLDivElement | null>(null);
  const chart = useRef<((show: boolean) => void) | null>(null);
  const [event, setEvent] = useState<Event>();
  const [notice, setNotice] = useState('');
  // The shared clock changes synchronously, before React commits a new
  // event. Retire the old stop first so a pending frame cannot rewind a
  // newly selected encounter to the previous alignment.
  const frame = useRef(0);
  function cancelStop() {
    cancelAnimationFrame(frame.current);
  }
  useLayoutEffect(() => {
    if (!event) return;
    function step(current: Event) {
      const playing = rate === speed || rate === current.playback;
      if (!enabled || dateRevision !== current.revision || (!playing && rate !== 0)) {
        if ((!enabled && playing && current.revision === dateRevision) || rate === current.playback) setRate(0);
        setEvent(undefined);
        return;
      }
      if (rate === 0) return;
      if (timeRef.current < current.time) {
        frame.current = requestAnimationFrame(() => step(current));
        return;
      }
      setDate(new Date(current.time));
      setRate(0);
      setEvent({ ...current, revision: current.revision + 1 });
    }
    frame.current = requestAnimationFrame(() => step(event));
    return cancelStop;
  }, [enabled, event, dateRevision, rate, setDate, setRate, timeRef]);

  const [pending,setPending]=useState<{launch:ShadowLaunch;restore?:()=>void}|undefined>(()=>{
    const launch=location.pathname==='/planets/jupiter'?readDouble(location.search):undefined;
    return launch?{launch}:undefined;
  });
  function showDouble(){
    cancelStop();
    setPending({launch:{},restore:event?.restore??saveClock()});
    return shadowIntro;
  }
  useLayoutEffect(()=>{
    if(!pending||!enabled||!engineReady)return;
    const id=requestAnimationFrame(()=>{
      if(!chart.current)return;
      const {comparison,both}=doubleEclipse();
      const {instant}=pending.launch;
      const autoplay=instant===undefined&&!reduced;
      const url=new URL(location.href);
      if(url.searchParams.has('shadowPair')){
        url.searchParams.delete('shadowPair');
        url.searchParams.delete('instant');
        history.replaceState(history.state,'',url);
      }
      setPending(undefined);
      setNotice('');
      setEvent({double:true,pair:'inner',comparison,time:shadowEnd,revision:dateRevision+1,
        restore:pending.restore??saveClock(),playback:shadowRate});
      setDate(new Date(instant??(autoplay?shadowStart:both)));
      setRate(autoplay?shadowRate:0);
      chart.current(true);
    });
    return ()=>cancelAnimationFrame(id);
  },[pending,enabled,engineReady,dateRevision,reduced,saveClock,setDate,setRate]);

  const [incoming] = useState(() => location.pathname==='/planets/jupiter' ? readMeeting(location.search) : undefined);
  const opened = useRef(false);
  useLayoutEffect(()=>{
    if(!incoming || opened.current || !enabled || !engineReady) return;
    const id = requestAnimationFrame(()=>{
      if(!chart.current) return;
      opened.current=true;
      const comparison=resolveMeeting(incoming);
      if(!comparison) return;
      const url=new URL(location.href);
      for(const key of ['meeting','alignment','instant']) url.searchParams.delete(key);
      history.replaceState(history.state,'',url);
      setEvent({time:incoming.alignment,pair:incoming.pair,comparison,revision:dateRevision+1,restore:saveClock()});
      setDate(new Date(incoming.instant));
      setRate(0);
      chart.current(true);
    });
    return ()=>cancelAnimationFrame(id);
  },[incoming,enabled,engineReady,dateRevision,saveClock,setDate,setRate]);

  function restore() {
    if (!event) return;
    cancelStop();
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
    cancelStop();
    onPlay?.();
    setEvent({ time, pair, comparison: comparePull(pair, time), revision: dateRevision + 1, restore: event?.restore ?? saveClock() });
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
      'Io makes four circuits while Europa makes two and Ganymede makes one. Repeated tugs help keep the orbits slightly oval. Jupiter’s changing pull flexes Io and heats its interior. Offer “show the tide graph”, “play the full approach”, “compare their pull and tides” or “restore my time”.'
    );
  }
  function seek(fraction: number) {
    if (!event?.comparison) return;
    cancelStop();
    setDate(new Date(event.double?shadowTime(fraction):approachTime(event.comparison, fraction)));
    setRate(0);
    setEvent({ ...event, revision: dateRevision + 1 });
  }
  function play(restart = false) {
    if (!event?.comparison) return;
    if(event.double){
      const reset=restart||timeRef.current>=shadowEnd;
      cancelStop();
      if(reset)setDate(new Date(shadowStart));
      setEvent({...event,revision:dateRevision+Number(reset)});
      setRate(shadowRate);
      return 'Playing the double eclipse.';
    }
    const {opposition, alignment}=event.comparison;
    const fromStart = restart || timeRef.current >= alignment || timeRef.current < opposition;
    const playback = (alignment-opposition)/(1000*approachSeconds);
    cancelStop();
    if (fromStart) setDate(new Date(opposition));
    setEvent({...event, playback, revision:dateRevision + Number(fromStart)});
    setRate(playback);
    return 'Playing '+pairNames[event.pair]+(fromStart?' from opposition':' from here')+' to the selected alignment. The full approach takes 16 seconds. Offer “pause the approach” or “compare their pull and tides”.';
  }
  function pause() {
    cancelStop();
    setRate(0);
    return 'Approach paused. Offer “resume the approach”.';
  }
  function jump(stop: Stop) {
    if (!event?.comparison) return;
    const aligned = stop === 'alignment';
    const time = aligned ? event.time : event.comparison.opposition;
    seek(aligned ? 1 : 0);
    return 'Paused with ' + pairNames[event.pair] +
      (aligned ? ' back at the same alignment. ' : ' on opposite sides of Jupiter. ') +
      pullReading(event, time);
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
    if(enabled&&event?.double){
      const reply=doubleCommand(message,timeRef.current,rate===0,seek,play);
      if(reply)return reply;
      const cue=meetingRequest(message,event.pair);
      if(cue?.action==='restore')return restore();
      if(cue?.action==='watch')return request(cue.pair,true);
      return;
    }
    if(enabled&&event?.comparison){
      if(/^play jupiter['’]s double eclipse[.!?]?$/i.test(message.trim()))return showDouble();
      const shadow=shadowCommand(message,event.comparison,timeRef.current,seek);
      if(shadow)return shadow.startsWith('No overlapping')?shadow+' Offer “play Jupiter’s double eclipse” for the July 2027 replay.':shadow;
    }
    const cue = meetingRequest(message, event?.pair);
    if (!enabled || !cue) return;
    if (cue.action === 'alignment' || cue.action === 'opposition') return jump(cue.action);
    if (cue.action === 'replay' || cue.action === 'resume') return play(cue.action === 'replay');
    if (cue.action === 'pause') return pause();
    if (cue.action === 'graph' || cue.action === 'hide') {
      if(!event?.comparison || !chart.current) return;
      chart.current(cue.action==='graph');
      return cue.action==='hide' ? 'Graph closed. Time is unchanged.' :
        'Showing the approach. Dashed gold shows mutual pull, solid blue shows the direct tidal gradient. Both start at one on opposite sides of Jupiter. '+tideReading(event,timeRef.current);
    }
    if (cue.action === 'tide') return event && tideReading(event,timeRef.current);
    if (cue.action === 'pull') return event && pullReading(event, timeRef.current);
    if (cue.action === 'locate')
      return 'At the current Orrery time, ' + describeThird(cue.pair, timeRef.current) + ' Follow the violet spoke.';
    return cue.action === 'restore' ? restore() : request(cue.pair, cue.action === 'watch');
  }
  return {
    jump, seek, play, pause, chart, plot, setPlot,
    showDouble,double:!!event?.double,
    overlap:()=>seek(shadowCursor(doubleEclipse().both)),
    comparison: enabled ? event?.comparison : undefined,
    stop: rate !== 0 ? undefined : displayTime.getTime() === event?.time ? 'alignment' :
      displayTime.getTime() === event?.comparison?.opposition ? 'opposition' : undefined,
    pair: enabled ? event?.pair : undefined,
    notice,
    answer,
    restore,
    watch: (pair: Pair, close: () => void) => request(pair, true, close),
    ready: engineReady,
  };
}
