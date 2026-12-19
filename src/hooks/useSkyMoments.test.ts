import { describe, expect, it } from 'vitest';
import { observationRequest } from './useSkyMoments';

describe('private sky requests', () => {
  it.each([
    ['Stella, can you save this sky?', 'save'],
    ['Remember this observation.', 'save'],
    ['Show me my last saved sky', 'latest'],
    ['Open the latest saved observation', 'latest'],
    ['Take me back to the moment we left!', 'departure'],
    ['Restore my launch moment', 'departure'],
  ])('recognizes %s', (message, intent) => {
    expect(observationRequest(message)).toBe(intent);
  });
  it.each([
    'Go back',
    'Restore my sky',
    'What would happen if I said save this sky?',
    'Show me the launch of Artemis',
    'When did we launch?',
    'Do not save this sky',
    'Save this sky and fly to Jupiter',
  ])('leaves %s alone', (message) => {
    expect(observationRequest(message)).toBeUndefined();
  });
});
