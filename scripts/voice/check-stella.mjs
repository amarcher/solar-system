// Read-only. Compare the actual attachments and individual server definitions.
// Do not log prompt text, raw API bodies, tool IDs, or account credentials.
import { prepareStella } from './prepare-stella-update.mjs';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';

const config = path => JSON.parse(readFileSync(new URL('../../'+path+'.json', import.meta.url), 'utf8'));
const desired = config('agent_configs/Solar-System-Explorer-Guide');
const names = [
  'navigate_to_planet', 'navigate_to_moon', 'navigate_to_sun', 'go_back', 'track_mission',
  'peel_sun_layer', 'switch_view_mode', 'set_time', 'set_time_speed', 'set_earth_tides',
  'set_constellation_lines', 'set_display_quality', 'show_rubin_finds', 'focus_rubin_find',
  'show_earth_companion', 'get_astronomy_news', 'explore_scene',
];
const expected = names.map(name => config('tool_configs/'+name));

// ElevenLabs expands omitted defaults on readback. Preserve non-default
// values, including hidden/constant arguments and additional properties.
function schema(value) {
  const out = {...value};
  for (const key of ['description','constant_value','dynamic_variable','allowed_values_dynamic_variable'])
    if (out[key] === '') delete out[key];
  for (const key of ['is_omitted','is_system_provided']) if (out[key] === false) delete out[key];
  for (const key of ['enum','allowed_values']) if (out[key] === null) delete out[key];
  if (out.type === 'object') {
    out.required = [...(out.required ?? [])].sort();
    out.properties = Object.fromEntries(Object.entries(out.properties ?? {}).map(([k,v])=>[k,schema(v)]));
  }
  return out;
}

export function compareTools(local, remote) {
  return Object.keys(local).filter(key => key === 'parameters'
    ? !isDeepStrictEqual(schema(local[key]),schema(remote?.[key]))
    : !isDeepStrictEqual(local[key],remote?.[key]));
}

export async function checkStella(agentId, get, { rehearse = false } = {}) {
  const live = await get('agents/'+encodeURIComponent(agentId));
  if (live.name !== desired.name || live.agent_id !== agentId) throw Error('Unexpected agent identity.');
  const before = live.conversation_config.agent.prompt;
  const prompt = rehearse ? prepareStella(live).conversation_config.agent.prompt : before;
  const changes = rehearse ? {
    promptChanged: before.prompt !== prompt.prompt,
    attachmentsAdded: prompt.tool_ids.length - before.tool_ids.length,
  } : undefined;
  const tracked = desired.conversation_config.agent.prompt;
  const tools = [];
  const cursors = new Set();
  let path = 'tools';
  while (path) {
    const page = await get(path);
    tools.push(...page.tools);
    if (!page.has_more) break;
    if (!page.next_cursor || cursors.has(page.next_cursor)) throw Error('Incomplete tool registry.');
    cursors.add(page.next_cursor);
    path = 'tools?cursor='+encodeURIComponent(page.next_cursor);
  }
  const issues = [];
  const ids = new Set(prompt.tool_ids);
  if (ids.size !== prompt.tool_ids.length) issues.push('Duplicate hosted attachments.');
  if (prompt.prompt !== tracked.prompt) issues.push('Hosted prompt differs from the staged guide.');
  const checked = new Set();
  for (const local of expected) {
    const matches = tools.filter(t=>t.tool_config.name === local.name);
    const attached = matches.filter(t=>ids.has(t.id));
    const candidates = attached.length ? attached : matches;
    if (candidates.length !== 1) {
      issues.push(local.name + (candidates.length ? ': ambiguous definitions.' : ': missing from the registry.'));
      continue;
    }
    const id = candidates[0].id;
    const detail = await get('tools/'+encodeURIComponent(id));
    if (detail.id !== id) throw Error('Tool identity changed during readback.');
    const mismatch = compareTools(local,detail.tool_config);
    if (mismatch.length) issues.push(local.name+': differs in '+mismatch.join(', ')+'.');
    if (!ids.has(id)) issues.push(local.name+': present but unattached.');
    if (!tracked.tool_ids.includes(id)) issues.push(local.name+': ID is not in the reviewed configuration.');
    checked.add(id);
  }
  if (tracked.tool_ids.some(id=>!checked.has(id))) issues.push('Unverified tool ID in the reviewed configuration.');
  if ([...ids].some(id=>!checked.has(id))) issues.push('Additional hosted attachments require review.');
  if (checked.size !== expected.length && !issues.length) issues.push('Expected distinct tool IDs.');
  return { checked: checked.size, expected: expected.length, issues, changes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 1 || args[0] !== '--candidate'))
    throw Error('Usage: node scripts/voice/check-stella.mjs [--candidate]');
  const key = process.env.ELEVENLABS_AGENTS_API_KEY;
  const id = process.env.VITE_ELEVENLABS_AGENT_ID;
  if (!key || !id) throw Error('Set ELEVENLABS_AGENTS_API_KEY and VITE_ELEVENLABS_AGENT_ID.');
  const result = await checkStella(id, async path => {
    const response = await fetch('https://api.elevenlabs.io/v1/convai/'+path, {
      method:'GET', redirect:'error', headers:{'xi-api-key':key}, signal:AbortSignal.timeout(12000),
    });
    if (!response.ok) throw Error('Stella readback failed (HTTP '+response.status+').');
    return response.json();
  }, { rehearse: args.includes('--candidate') });
  if (result.changes) {
    console.log('In-memory rehearsal only. Prompt changed: '+result.changes.promptChanged+
      '. Attachments added: '+result.changes.attachmentsAdded+'. All other settings preserved.');
  }
  console.log('Read '+result.checked+' of '+result.expected+' expected client tool definitions.');
  for (const issue of result.issues) console.log(issue);
  if (result.issues.length) process.exitCode = 1;
}
