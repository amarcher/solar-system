import { readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';

const desired = JSON.parse(
  readFileSync(new URL('../../agent_configs/Solar-System-Explorer-Guide.json', import.meta.url), 'utf8'),
);

// Full settings stay private. Both the offline writer and read-only rehearsal
// use the same merge, with the current guide as the source of all other fields.
export function prepareStella(baseline) {
  if (baseline.name !== desired.name) throw new Error('Baseline is not the Solar System Explorer Guide');
  const update = desired.conversation_config.agent.prompt;
  const required = new Set(update.tool_ids);
  if (
    required.size < 15 ||
    required.size !== update.tool_ids.length ||
    update.tool_ids.some(id => !/^tool_[a-z0-9]+$/.test(id) || /^tool_\d+$/.test(id))
  ) throw new Error('Check the reviewed Stella tool IDs against a fresh server readback');
  const candidate = structuredClone(baseline);
  const prompt = candidate.conversation_config.agent.prompt;
  if (!Array.isArray(prompt.tool_ids) || new Set(prompt.tool_ids).size !== prompt.tool_ids.length)
    throw new Error('Missing or duplicate baseline attachments. Review the export.');
  prompt.prompt = update.prompt;
  for (const id of required) if (!prompt.tool_ids.includes(id)) prompt.tool_ids.push(id);
  verifyPreserved(baseline, candidate);
  return candidate;
}

// Compare the entire export, ignoring only the reviewed prompt and additions.
export function verifyPreserved(baseline, candidate) {
  const restored = structuredClone(candidate);
  const before = baseline.conversation_config.agent.prompt;
  const after = restored.conversation_config.agent.prompt;
  const allowed = new Set(desired.conversation_config.agent.prompt.tool_ids);
  if (after.tool_ids.slice(before.tool_ids.length).some(id => !allowed.has(id)) ||
      new Set(after.tool_ids).size !== after.tool_ids.length)
    throw new Error('Unexpected tool attachment change.');
  after.prompt = before.prompt;
  after.tool_ids = after.tool_ids.slice(0, before.tool_ids.length);
  if (!isDeepStrictEqual(restored, baseline)) throw new Error('Unrelated live settings or attachments changed.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [baselinePath, outputPath] = process.argv.slice(2);
  if (!baselinePath?.endsWith('.local') || !outputPath?.endsWith('.local'))
    throw new Error('Usage: node scripts/voice/prepare-stella-update.mjs LIVE_BASELINE.local CANDIDATE.local');
  const candidate = prepareStella(JSON.parse(readFileSync(baselinePath, 'utf8')));
  writeFileSync(outputPath, JSON.stringify(candidate, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
  console.log('Private candidate prepared. Check the tool registry separately before release.');
}
