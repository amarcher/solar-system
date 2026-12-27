import assert from 'node:assert/strict';

export async function checkSpokenStops(p, say, context, room = false) {
  await context('[The Ocean Worlds 1 of 5]');
  await say('List the stops');
  await context('5. Europa’s ocean');
  await say('What’s next?');
  await context('Next stop is 2.');
  await say('Jump to chapter nine');
  await context('There are 5 stops.');
  await say('Pause journey');
  await context('Journey paused.');
  await say('Jump to chapter three');
  await context('resume journey');
  await say('Resume journey');
  await context('[The Ocean Worlds 1 of 5]');
  await say('Take me to stop three');
  if (room) {
    await context('Go to space');
    assert.ok(!await p.evaluate(()=>scene.getObjectByName('Titan surface')));
  } else await context('[The Ocean Worlds 3 of 5]');
  if (!room) await say('Go back to the first chapter');
  if (!room) await context('[The Ocean Worlds 1 of 5]');
  if (room) await say('Repeat this chapter');
  console.log('Spoken itinerary, pause and direct chapter selection passed');
}
