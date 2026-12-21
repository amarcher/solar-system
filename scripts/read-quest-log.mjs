// Read just the installed app's local launch record from a USB Quest.
// No headset wakeup, navigation, permissions, or persistent port forward.
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';

// Honor adb's standard selector when other USB devices are connected.
const selector = process.env.ANDROID_SERIAL ? ['-s', process.env.ANDROID_SERIAL] : ['-d'];
const adb = (...args) => execFileSync('adb', [...selector, ...args], {
  encoding: 'utf8', timeout: 8000,
}).trim();

async function readLog(port) {
  const endpoint = '127.0.0.1:' + port;
  const response = await fetch('http://' + endpoint + '/json', {
    signal: AbortSignal.timeout(5000), redirect: 'error',
  });
  if (!response.ok) throw Error('Quest browser debugging is unavailable.');
  const pages = (await response.json()).filter(page => {
    if (page.type !== 'page' || !URL.canParse(page.url)) return false;
    const url = new URL(page.url);
    return url.origin === 'https://spaceexplorer.tech' && url.pathname === '/ar'
      && url.searchParams.get('launch') === 'app';
  });
  if (!pages.length) throw Error('Open the installed Solar System app on the USB Quest.');
  if (pages.length > 1) throw Error('Multiple app pages are open. Retry after the handoff.');
  if (!/^[a-z0-9-]+$/i.test(pages[0].id)) throw Error('Unexpected browser target.');
  const ws = new WebSocket('ws://' + endpoint + '/devtools/page/' + pages[0].id);
  try {
    const signal = AbortSignal.timeout(8000);
    await once(ws, 'open', { signal });
    ws.send(JSON.stringify({
      id: 1, method: 'Runtime.evaluate',
      params: {
        expression: `location.origin === 'https://spaceexplorer.tech' && location.pathname === '/ar'
          && new URLSearchParams(location.search).get('launch') === 'app'
          && localStorage.getItem('ar-launch-log-app')`,
        returnByValue: true,
      },
    }));
    for (;;) {
      const [event] = await once(ws, 'message', { signal });
      const message = JSON.parse(event.data);
      if (message.id !== 1) continue;
      const log = message.result?.result?.value;
      if (typeof log !== 'string') throw Error('No readable app launch log on this device.');
      return log.split('\n\n--- the launch before ---')[0];
    }
  } finally {
    ws.close();
  }
}

try {
  const port = adb('forward', 'tcp:0', 'localabstract:chrome_devtools_remote');
  if (!/^\d+$/.test(port)) throw Error('Could not open a USB debugging connection.');
  try {
    console.log(await readLog(port));
  } finally {
    adb('forward', '--remove', 'tcp:' + port);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
