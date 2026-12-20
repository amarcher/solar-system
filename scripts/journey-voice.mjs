// Observe the OS voice when available. The deterministic mode holds each
// utterance until interrupted so that cancellation is exercised at every stop.
export function journeyVoice(mode) {
  const calls = (window.readings = []);
  const synth = window.speechSynthesis;
  const native = mode === 'native';
  if (!native) {
    const local = { name: 'Local', lang: 'en-US', localService: true, default: true };
    const remote = { name: 'Online', lang: 'en-US', localService: false, default: true };
    synth.getVoices = () => (mode === 'remote' ? [remote] : [remote, local]);
    window.SpeechSynthesisUtterance = class extends EventTarget {
      constructor(text) {
        super();
        this.text = text;
      }
    };
  }
  const speak = synth.speak.bind(synth);
  const cancel = synth.cancel.bind(synth);
  let active;
  synth.speak = (u) => {
    const record = {
      text: u.text,
      voice: u.voice?.name,
      local: u.voice?.localService,
      starts: 0,
      ended: false,
      canceled: false,
    };
    active = record;
    calls.push(record);
    if (native) {
      u.addEventListener('start', () => record.starts++);
      u.addEventListener('end', () => (record.ended = true));
      u.addEventListener('error', (e) => (record.error = e.error));
      speak(u);
    } else {
      record.starts++;
      window.finishReading = () => {
        record.ended = true;
        u.onend?.();
      };
    }
  };
  synth.cancel = () => {
    if (active) active.canceled = true;
    if (native) cancel();
  };
}
