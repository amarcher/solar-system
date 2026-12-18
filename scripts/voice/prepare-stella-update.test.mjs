import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { prepareStella, verifyPreserved } from './prepare-stella-update.mjs';

const guide = JSON.parse(readFileSync(new URL('../../agent_configs/Solar-System-Explorer-Guide.json', import.meta.url), 'utf8'));
const live = {
  name: guide.name,
  conversation_config: {
    agent: { prompt: { prompt: 'previous', tool_ids: ['existing'], llm: 'model' } },
    tts: { voice_id: 'voice' },
  },
  platform_settings: { privacy: { record_voice: false } },
  workflow: { nodes: [{ id: 'entry' }] },
};

it('adds only reviewed IDs, preserves other settings and never mutates the export', () => {
  const original = structuredClone(live);
  const candidate = prepareStella(live);
  const wanted = guide.conversation_config.agent.prompt;
  expect(candidate.conversation_config.agent.prompt).toEqual({
    llm: 'model', prompt: wanted.prompt, tool_ids: ['existing', ...wanted.tool_ids],
  });
  expect(live).toEqual(original);
  expect(prepareStella(candidate)).toEqual(candidate);
});

it('reports changes to nested settings or existing attachments', () => {
  for (const edit of [
    c => { c.conversation_config.agent.prompt.llm = 'other'; },
    c => { c.conversation_config.tts.voice_id = 'other'; },
    c => { c.platform_settings.privacy.record_voice = true; },
    c => { c.workflow.nodes = []; },
    c => { c.conversation_config.agent.prompt.tool_ids.shift(); },
    c => { c.conversation_config.agent.prompt.tool_ids.push('unreviewed'); },
  ]) {
    const changed = prepareStella(live);
    edit(changed);
    expect(() => verifyPreserved(live, changed)).toThrow();
  }
});

it('rejects a different guide, incomplete attachments and duplicates', () => {
  expect(() => prepareStella({ ...live, name: 'Other' })).toThrow();
  for (const ids of [undefined, ['a', 'a']]) {
    const changed = structuredClone(live);
    changed.conversation_config.agent.prompt.tool_ids = ids;
    expect(() => prepareStella(changed)).toThrow();
  }
});
