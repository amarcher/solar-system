import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';

// Keep the built ElevenLabs client and both audio worklets. The input is
// silence and the socket terminates in Playwright, never at the provider.
export async function prepareAudioTest(page) {
  const external = [];
  let socket;
  const messages = new Set();
  await page.addInitScript(() => {
    window.audioInputs = [];
    window.converters = [];
    const load = AudioWorklet.prototype.addModule;
    AudioWorklet.prototype.addModule = async function (url, options) {
      const asset = new URL(url, location.href);
      if (asset.protocol !== 'blob:' && asset.origin !== location.origin) throw Error('External worklet');
      await load.call(this, url, options);
      if (asset.pathname.includes('libsamplerate.worklet')) window.converters.push(asset.origin);
    };
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        // Exercise conversion even on Chrome versions with native 16 kHz support.
        getSupportedConstraints: () => ({}),
        getUserMedia: async () => {
          const context = new AudioContext({sampleRate: 16000});
          const sink = context.createMediaStreamDestination();
          window.audioInputs.push({context, sink});
          return sink.stream;
        },
      },
    });
  });
  await page.routeWebSocket(/.*/, ws => {
    if (new URL(ws.url()).host === new URL(page.url()).host) {
      ws.connectToServer(); // Vite hot reload
      return;
    }
    socket = ws;
    ws.onMessage(raw => {
      const packet = JSON.parse(raw);
      if (packet.type) messages.add(packet.type);
      if (packet.user_audio_chunk) messages.add('audio');
      if (packet.type === 'conversation_initiation_client_data') {
        ws.send(JSON.stringify({
          type: 'conversation_initiation_metadata',
          conversation_initiation_metadata_event: {
            conversation_id: 'local_test', agent_output_audio_format: 'pcm_16000', user_input_audio_format: 'pcm_16000',
          },
        }));
      }
    });
  });
  return {
    external,
    async verify(select, label = 'Talk to Stella') {
      assert.equal(await page.evaluate(() => converters.length), 0);
      await select(label);
      await page.waitForFunction(() => audioInputs.length > 0);
      for (let i = 0; i < 100 && !(messages.has('audio') && messages.has('contextual_update')); i++) {
        await delay(100);
      }
      assert.deepEqual(external, []);
      const status = await page.evaluate(() => ({
        converters: converters.length, inputs: audioInputs.length, panels: Object.keys(panels()),
      }));
      assert.equal(status.converters, 2, JSON.stringify({...status, messages: [...messages]}));
      assert.ok(messages.has('audio') && messages.has('contextual_update'), 'audio startup failed');
      // Follow a short, quiet test signal through the actual SDK decoder,
      // resampler and playback stream. An open socket alone can be silent.
      await page.evaluate(async () => {
        const element = Array.from(document.querySelectorAll('audio'))
          .find(audio => audio.srcObject instanceof MediaStream);
        if (!element) throw Error('Missing Stella playback stream');
        const context = new AudioContext();
        await context.resume();
        const analyser = context.createAnalyser();
        context.createMediaStreamSource(element.srcObject).connect(analyser);
        window.playback = { context, element, analyser, samples: new Float32Array(analyser.fftSize) };
      });
      const pcm = Buffer.alloc(16000);
      for (let i = 0; i < pcm.length; i += 2)
        pcm.writeInt16LE(Math.round(512 * Math.sin(i * Math.PI / 32)), i);
      socket.send(JSON.stringify({
        type: 'audio', audio_event: {event_id: 1, audio_base_64: pcm.toString('base64')},
      }));
      await page.waitForFunction(() => {
        const {element, analyser, samples} = playback;
        analyser.getFloatTimeDomainData(samples);
        return !element.paused && !element.muted && element.volume > 0 &&
          element.currentTime > 0 && samples.some(x => Math.abs(x) > .005);
      });
      await page.evaluate(() => playback.context.close());
      socket.send(JSON.stringify({
        type: 'client_tool_call',
        client_tool_call: { tool_name: 'navigate_to_planet', tool_call_id: 'local', parameters: {name:'Jupiter'} },
      }));
      await page.waitForFunction(() => panels().Jupiter);
      await page.evaluate(() => device.quaternion.set(-Math.sin(.25),0,0,Math.cos(.25)));
      await page.waitForFunction(() => panels()['Stop Stella']);
      await select('Stop Stella');
      await page.waitForFunction(() => audioInputs.length && audioInputs.every(({sink}) =>
        sink.stream.getAudioTracks().every(track => track.readyState === 'ended')));
      await page.evaluate(() => Promise.all(audioInputs.map(({context}) => context.close())));
      assert.ok(messages.has('client_tool_result'));
      console.log('Local voice worklets, silent input, incoming playback, Jupiter navigation and hangup passed');
    },
  };
}
