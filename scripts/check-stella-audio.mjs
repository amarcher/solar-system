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
      console.log('Local voice worklets, silent input, Jupiter navigation and hangup passed');
    },
  };
}
