import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { checkStella, compareTools } from './check-stella.mjs';

const load = file => JSON.parse(readFileSync(new URL('../../'+file+'.json',import.meta.url),'utf8'));
const agent = load('agent_configs/Solar-System-Explorer-Guide');
const scene = load('tool_configs/explore_scene');

it('accepts expanded API defaults but detects a different client contract', () => {
  const hosted = structuredClone(scene);
  Object.assign(hosted.parameters.properties.scene, { dynamic_variable:'', is_system_provided:false, constant_value:'' });
  expect(compareTools(scene,hosted)).toEqual([]);
  hosted.parameters.properties.scene.enum.pop();
  expect(compareTools(scene,hosted)).toEqual(['parameters']);
  hosted.parameters = structuredClone(scene.parameters);
  hosted.parameters.properties.scene.is_omitted = true;
  hosted.expects_response = false;
  expect(compareTools(scene,hosted)).toEqual(['expects_response','parameters']);
});

it('distinguishes an unattached tool from a missing one and checks the individual definition', async () => {
  const paths = [];
  const result = await checkStella('test', async path => {
    paths.push(path);
    if (path === 'agents/test') return {...agent,agent_id:'test'};
    if (path === 'tools') return {tools:[],has_more:true,next_cursor:'a+b'};
    const tool = {id:'scene',tool_config:scene};
    if (path === 'tools?cursor=a%2Bb') return {tools:[tool],has_more:false};
    if (path === 'tools/scene') return {...tool,tool_config:{...scene,type:'webhook'}};
    throw Error('Unexpected path');
  });
  expect(paths).toHaveLength(4);
  expect(result.issues).toContain('explore_scene: differs in type.');
  expect(result.issues).toContain('explore_scene: present but unattached.');
  expect(result.issues).toContain('get_astronomy_news: missing from the registry.');
});

it('does not mistake the wrong guide or a partial registry for a complete check', async () => {
  await expect(checkStella('test',async()=>({...agent,agent_id:'other'}))).rejects.toThrow('identity');
  await expect(checkStella('test',async path=>path==='agents/test'
    ? {...agent,agent_id:'test'} : {tools:[],has_more:true,next_cursor:'same'})).rejects.toThrow('registry');
});

it('rehearses on a copy and still reports absent registry definitions', async () => {
  const live = structuredClone(agent);
  live.agent_id = 'test';
  live.conversation_config.agent.prompt.prompt = 'old text';
  live.conversation_config.agent.prompt.tool_ids.pop();
  const original = structuredClone(live);
  const result = await checkStella('test', async path => {
    if (path === 'agents/test') return live;
    if (path === 'tools') return {tools: [], has_more: false};
    throw Error('Unexpected request');
  }, { rehearse: true });
  expect(live).toEqual(original);
  expect(result.changes).toEqual({promptChanged: true, attachmentsAdded: 1});
  expect(result.issues).not.toContain('Hosted prompt differs from the staged guide.');
  expect(result.issues).toContain('explore_scene: missing from the registry.');
  expect(result.issues).toContain('get_astronomy_news: missing from the registry.');
  expect(JSON.stringify(result)).not.toContain('old text');
});
