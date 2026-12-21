import { Dawn } from '../features/mercury/dawn';
import { Descent } from '../features/venus/descent';
import { JupiterSection } from '../features/interior/jupiter';
import { Seasons } from '../features/seasons/model';
import { closest } from '../features/neptune/trajectory';
import { Passage, seekTime } from '../features/neptune/passage';
import type { Demo } from './routes';

// A chapter opens the ordinary interactive exhibit. Only an explicit
// demonstration changes the visitor's clock or selects a feature.
export const impossibleChapters = [
  {
    scene: 'dawn',
    planet: 'mercury',
    title: 'The Sun changes its mind',
    line: 'Pick a notch in Mercury’s skyline. Watch the bright edge of the Sun against that one spot. How many sunrises can you get in a single morning?',
    listen:
      'Keep watching the ridge. If the Sun slips away, give it a little time. We’re squeezing twenty Earth days into about half a minute. Here on the equator, at just the right longitude, the Sun can peek over the horizon, sink back down, then rise a second time. Try this with your hands. Hold one fist still for the Sun. Move the other one around it for Mercury, slowly turning your wrist as you go. Those two motions compete. Mercury spins three times in the time it takes to go around the Sun twice. But its path is stretched out. As Mercury swings close to the Sun it races ahead, briefly going around the Sun faster than it turns. That’s when the Sun seems to back up. Try catching the first glimmer again. Which way will it move next?',
    demo: 'rewindDawn',
    discovery:
      'Follow the Sun from its first peek. To make the reversal disappear, try the circular orbit control. Mercury keeps the same spin.',
    source: 'https://science.nasa.gov/mercury/facts/',
  },
  {
    scene: 'descent',
    planet: 'venus',
    title: 'Sea level in the sky',
    line: 'Imagine carrying a pressure gauge from a beach on Earth into the clouds of Venus. How far down before it reads the same pressure as it did on the beach?',
    listen:
      'Picture a little pressure gauge riding down with you. High above the clouds there’s very little air pressing on it. As we drop, more and more of the atmosphere piles up overhead. Make a guess before you check. Will our gauge reach Earth sea level pressure in the sunshine above the clouds, down inside them, or only when we can see rocks? There’s a second surprise waiting down below. We just left Mercury, the planet closest to the Sun. Yet the hottest ground on either planet is here. Sunlight warms the ground. The ground gives off infrared light, and the thick atmosphere absorbs and sends much of that energy back down. By the time you reach the rocks, the pressure is like being nearly a kilometer underwater on Earth. Try finding that beach pressure now. Look at how much farther there is to fall.',
    demo: 'beach',
    discovery:
      'About 50 kilometers above the ground in this model. The pressure feels familiar. Carbon dioxide and clouds of sulfuric acid make this air dangerous.',
    source: 'https://science.nasa.gov/venus/venus-facts/',
  },
  {
    scene: 'inside',
    planet: 'jupiter',
    title: 'A metal you can stir',
    line: 'On Venus we eventually hit rock. Where would a falling probe stop inside Jupiter? Open the planet and look for the place you could stand.',
    listen:
      'Start at the bands of clouds. Imagine sinking below the lowest one you can see. The weight of everything overhead keeps building. The hydrogen gets denser and denser. You could pass from gas into fluid without ever splashing through a surface. And then something wonderful happens. Think of a copper wire carrying an electric current. Deep inside Jupiter, the pressure is so enormous that hydrogen itself can carry currents like a metal. Imagine a whole region of the planet filled with that moving, conducting fluid. Its motion helps generate a vast magnetic field. Try finding that region now. The cutaway is an illustration. The colors help us see where the material changes. Deep down even the boundary of the core may be fuzzy, with heavy material mixed into the hydrogen. Where would you put a landing pad?',
    demo: 'conductor',
    discovery:
      'The highlighted fluid is metallic hydrogen. The arcs sketch Jupiter’s magnetic field. The colors and sharp boundaries are artistic choices.',
    source: 'https://science.nasa.gov/jupiter/jupiter-facts/',
  },
  {
    scene: 'seasons',
    planet: 'uranus',
    title: 'A childhood in daylight',
    line: 'Follow the amber end of the pole on Uranus. Imagine a birthday there every Earth year. How many birthdays could go by before the Sun sets?',
    listen:
      'Watch the planet travel around the Sun. The pole keeps pointing nearly the same way in space. On one side of the orbit that pole leans toward the light. Halfway around it points away. Find the moment when the boundary between day and night runs through both poles. That’s an equinox. Now imagine you’re floating over the north pole just as the Sun comes up. A spin takes only about seventeen hours. The whole planet turns beneath you again and again while the Sun stays up. One trip around the Sun takes about eighty four Earth years. Half of that is roughly forty two birthdays between sunrise and sunset at the pole. Freeze northern summer and see if you can work out which end is in darkness. Try comparing Earth at the same season. What changes when you straighten the axis?',
    demo: 'solstice',
    discovery:
      'Northern summer on Uranus. The amber end points almost at the Sun. Half an orbit later, the opposite pole gets its turn in the light.',
    source: 'https://science.nasa.gov/uranus/facts/',
  },
  {
    scene: 'encounter',
    planet: 'neptune',
    title: 'The moon that goes against the flow',
    line: 'Ride with Voyager 2 past Neptune. Look for Triton, a moon that travels around Neptune against the planet’s spin. How did it get there?',
    listen:
      'We’ve borrowed the path Voyager flew in August nineteen eighty nine. The clock slows near each close pass. Watch the blue planet give way to a much smaller world. Imagine trying to work out the history of this moon from a single visit. One clue comes from its orbit. Most large moons go around their planet in the same direction the planet turns. Triton goes the other way. Scientists think it may once have traveled around the Sun on its own before Neptune captured it. Another clue came from the ice. Even this far from the warmth of the Sun, Voyager photographed plumes rising from the surface. Go to the sunlit view and search for places where the texture changes. Some areas look plain gray because our map has gaps. Imagine taking the next photograph. Which part of Triton would you choose?',
    demo: 'tritonPass',
    discovery:
      'One hour before closest approach, over half of Triton’s disk is lit. Press play and watch it thin to a crescent as Voyager flies past.',
    source: 'https://science.nasa.gov/neptune/moons/triton/',
  },
] as const;

export type ImpossibleStop = (typeof impossibleChapters)[number]['scene'];
export function impossibleChapter(scene: string) {
  return impossibleChapters.find((c) => c.scene === scene);
}
export function isImpossibleStop(scene: string): scene is ImpossibleStop {
  return !!impossibleChapter(scene);
}

export function impossibleScene(model: unknown): ImpossibleStop | undefined {
  if (model instanceof Dawn && model.loaded) return 'dawn';
  if (model instanceof Descent && model.loaded) return 'descent';
  if (model instanceof JupiterSection) return 'inside';
  if (model instanceof Seasons && model.data) return 'seasons';
  if (model instanceof Passage && model.data) return 'encounter';
}

export function demonstrateImpossible(model: unknown, demo: Demo, reduced: boolean) {
  if (demo === 'rewindDawn' && model instanceof Dawn) {
    model.changeSite(false);
    model.circular = false;
    model.center();
    model.seek(-4.5);
    if (!reduced) model.paused = false;
    if (model.headset && !model.room) model.scope = true;
    model.changed();
    return model.brief();
  }
  if (demo === 'beach' && model instanceof Descent) {
    model.instruments = true;
    model.stop(50.4);
    return model.brief();
  }
  if (demo === 'conductor' && model instanceof JupiterSection) {
    model.show('metal');
    return model.brief();
  }
  if (demo === 'solstice' && model instanceof Seasons && model.data) {
    model.setUpright(false);
    if (model.world !== 'uranus') model.compare('uranus');
    model.close = false;
    model.stop(2);
    return model.brief(true);
  }
  if (demo === 'tritonPass' && model instanceof Passage && model.data) {
    // At closest approach only 12% of the disk is illuminated. Use the
    // inbound geometry, preserving the trajectory and the real Sun.
    model.ride();
    model.seek(seekTime(closest(model.data, 'triton').seconds - 3600));
    return model.brief();
  }
}
