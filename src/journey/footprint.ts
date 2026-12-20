import type { Bennu } from '../features/bennu/model';
import type { Signal } from '../features/voyager/model';
import type { Demo } from './routes';

// Scene names double as observation links so ending a journey leaves the
// visitor with a standalone photograph or model they can still share.
export const footprintChapters = [
  {
    scene: 'perseverance',
    title: 'Who came this way?',
    line: 'Somewhere in this view of Mars, a visitor left a trail. Start below the pale rocks of Singing Canyon. Can you find two curves that bend together?',
    listen:
      'Look at the little ripples across the dark ground. If you were trying to find your way back across this hillside, how would you tell marks made by the wind from marks made by wheels? Try tracing one line with your finger. When it turns, does another line follow it around the bend? The camera that took this picture came here on the very wheels that left those tracks. You’re looking back with Perseverance. The rover took thirty six pictures to make this one panorama. Imagine waiting for all those pieces to arrive on Earth and then finding the path you helped choose, pressed into the ground of another world.',
    demo: 'tracks',
    discovery:
      'Perseverance left those paired tracks. Follow them uphill with your eyes and imagine the view when the rover was over there.',
    source:
      'https://www.jpl.nasa.gov/images/pia26835-nasas-perseverance-views-layered-slopes-of-singing-canyon/',
  },
  {
    scene: 'curiosity',
    title: 'A mountain without a ruler',
    line: 'A different rover, a different part of Mars. How tall would you guess this hill is? Try counting the bands of rock before you decide.',
    listen:
      'This is the view from Curiosity. Start at the top of the big mound and try to follow a ledge all the way from one side to the other. Imagine you could walk along it. Would it carry you all the way around? Now pull back and look to the right. There’s another mound over there, with a wide valley in between. Curiosity is traveling through that valley. Back on Earth, the team fitted together twenty nine pictures and adjusted the colors to look like daylight at home. What’s missing here that would help you judge the height? A tree? A house? Keep your guess in mind as you look closer.',
    demo: 'layers',
    discovery:
      'That’s Mishe Mokwa. Curiosity’s team estimates it stands about 200 meters tall. Picture a stack of fifty buses, each four meters tall.',
    source: 'https://www.jpl.nasa.gov/images/pia26807-curiositys-panorama-of-mishe-mokwa-butte/',
  },
  {
    scene: 'huygens',
    title: 'Within arm’s reach',
    line: 'This was the view when the Huygens probe landed on Saturn’s moon Titan. Look just below the middle of the picture. Could you hold those two stones in your hands?',
    listen:
      'Give your eyes time to settle into that orange light. Pick out the rounded object on the left, then the smaller one a little closer to the center. Imagine reaching out from the camera. Would you need to take a step first? Those two objects are only about eighty five centimeters away. When scientists first saw the picture, even they had to work out whether they were looking at big blocks or little pebbles. Here’s a way to check your guess. Put the two stones side by side at the same scale. We only have this one view, so you get to imagine what’s hiding on the other side.',
    demo: 'stones',
    discovery:
      'About 15 and 4 centimeters across. The models use those estimated widths. The shapes around the back are imagined.',
    source: 'https://science.nasa.gov/resource/first-color-view-of-titans-surface-2/',
  },
  {
    scene: 'bennu',
    title: 'One brief touch',
    line: 'Turn the asteroid Bennu around. If you had one chance to reach down and collect a handful of loose rock, where would you try?',
    listen:
      'Find a patch that looks smooth. Turn the model a little. Does the patch still look safe from the side? A place that looks clear from straight above might have a steep wall beside it. Now imagine reaching down from a spacecraft with a long arm. You have to get close enough to touch the ground and still keep the rest of your spacecraft out of the way. In October twenty twenty, a team on Earth did just that with a spacecraft called Osiris Rex. Bring up the sampling site to compare their choice with yours. This model lets us explore the shape of the asteroid. The marker is a guide to the neighborhood.',
    demo: 'sample',
    discovery:
      'The team called this spot Nightingale. OSIRIS-REx touched down here, backed away and sent a sample home to Earth.',
    source: 'https://science.nasa.gov/svs/osiris-rex-touches-asteroid-bennu/',
  },
  {
    scene: 'voyager',
    title: 'A footprint made of light',
    line: 'Voyager 1 has reached the space between stars. Imagine sending it a greeting. In this simulation we give the signal a full day to get there. When could you hear back?',
    listen:
      'Pick a time to send your message. Let’s say it’s breakfast on Monday. Watch the clock as the radio signal travels. Radio waves travel at the speed of light. In our example it’s breakfast on Tuesday by the time your hello reaches the spacecraft. Imagine it could answer straight away. What day would it be when the reply reached you? We’ve squeezed the distances and sped up the clock. The real travel time changes as Earth and Voyager move. Think back to those tracks on Mars. We could see exactly where the rover had been. Out here, how would you show someone that people had reached this far?',
    demo: 'ping',
    discovery:
      'Breakfast on Wednesday. Two days for a round trip in this example. This is a simulated exchange, with no transmission to the real spacecraft.',
    source: 'https://www.jpl.nasa.gov/missions/voyager-1/',
  },
] as const;
export type FootprintStop = (typeof footprintChapters)[number]['scene'];
export function isFootprintStop(scene: string): scene is FootprintStop {
  return footprintChapters.some((stop) => stop.scene === scene);
}

// Photo framing is different on a screen and a curved XR panel. The
// spacecraft and asteroid models share the same controls in both places.
export function demonstrateFootprint(
  demo: Demo,
  view: {
    rover?: (target: 'tracks' | 'layers') => void;
    stones?: () => void;
    rock?: Bennu;
    signal?: Signal;
  },
) {
  if ((demo === 'tracks' || demo === 'layers') && view.rover) {
    view.rover(demo);
    return demo === 'tracks' ? 'Framing the tracks in the panorama.' : 'Framing the layers in the panorama.';
  }
  if (demo === 'stones' && view.stones) {
    view.stones();
    return 'Comparing the illustrated pebbles at the same scale.';
  }
  if (demo === 'sample' && view.rock) {
    view.rock.aim(true);
    return 'Turning toward Nightingale. Wait for arrival.';
  }
  if (demo === 'ping' && view.signal) {
    view.signal.seek(0);
    view.signal.play(true);
    return 'Replaying the simulated radio exchange.';
  }
}
