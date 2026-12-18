import workletUrl from '@alexanderolsen/libsamplerate-js/dist/libsamplerate.worklet.js?url';

// The SDK passes libsampleratePath to the microphone but omits it when
// creating the speaker. Serve the same pinned converter for both paths.
export function addLibsamplerateModule(context: AudioContext) {
  return context.audioWorklet.addModule(workletUrl);
}
