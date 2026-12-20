// The short lines also fit the headset's notes. The speaker can add a
// longer observation without covering the scene with a transcript.
export const homeChapters = [
  {
    scene: 'home-neptune',
    title: 'Four hours from the Sun',
    line: 'Imagine the Sun sends out one flash. It takes about four hours to reach Neptune. We’ll travel home against the light, watching that wait get shorter.',
    listen:
      'Look for the boundary between daylight and night on the blue globe. Imagine standing on a cloud there and watching the Sun rise. From here the Sun would be a tiny disk. Neptune is about thirty times as far from the Sun as Earth is. Spread the same light over a sphere thirty times as wide and each patch gets only one nine hundredth as much. We brighten these worlds and shorten the distances so you can see them. Neptune takes about a hundred and sixty five Earth years to circle the Sun. Imagine leaving a message here for someone to open one Neptune year from now. Who would you write to?',
    source: 'https://science.nasa.gov/neptune/facts/',
  },
  {
    scene: 'home-uranus',
    title: 'A world on its side',
    line: 'Two hours and forty minutes. Find the thin rings around Uranus. Imagine pushing a pencil through their center, straight through the planet. That’s its spin axis.',
    listen:
      'Turn the view until you can see the rings open up, then try to make them disappear edge on. The planet is tipped nearly ninety eight degrees. At one point in its orbit, a pole points almost straight toward the Sun. Imagine watching the Sun go round and round above your horizon without ever setting. Then imagine the long night at the opposite pole. A trip around the Sun here takes eighty four Earth years. How many birthdays could you celebrate in a single season? Keep the direction of that imaginary pencil in mind. Our next world wears a much brighter set of rings. See if you can find its axis the same way.',
    source: 'https://science.nasa.gov/uranus/facts/',
  },
  {
    scene: 'home-saturn',
    title: 'A clock made of ice',
    line: 'About eighty minutes. The wait has roughly halved since Uranus. Turn Saturn’s rings edge on. What looked like one solid disk is a crowd of icy objects in orbit.',
    listen:
      'Pick a spot near the inside of the bright rings and imagine leaving a tiny flag on one piece of ice. Now leave another flag near the outside. Which one gets around first? The inside flag has a shorter trip, and the pull of Saturn is stronger there. It moves faster, too. Even if the two flags start side by side along a straight line from Saturn, that line will bend. The rings in this view blend the pieces together. Try tracing those two paths with your fingers. Along that same line, imagine a third flag, this time riding a moon beyond the main rings. Which of the three flags would take longest to come back?',
    source: 'https://science.nasa.gov/saturn/facts/',
  },
  {
    scene: 'home-jupiter',
    title: 'A day in ten hours',
    line: 'Forty three minutes. Find a dark belt on Jupiter. Follow it around the globe. Nearby bands of clouds can race in opposite directions.',
    listen:
      'Imagine you could watch a single storm all the way around this giant world. You would barely have time for a night of sleep before it came back into view. Jupiter has the shortest day of any planet in our solar system. Now look away from the clouds and find the little worlds around them. We make small moons easier to see here. Picture the whole scene shrinking down until all you can make out is a single bright point. That is how you might meet Jupiter again from the ground. If you had a telescope trained on that point, what could you use to tell it apart from a star? Look at how the moons line up.',
    source: 'https://science.nasa.gov/jupiter/facts/',
  },
  {
    scene: 'home-earth',
    title: 'Choose your horizon',
    line: 'Eight minutes and a little more. Pick a spot on Earth for your sky, or continue with the current observing site. The default is Greenwich.',
    listen:
      'Try to find a coastline you know. Notice how much of the globe you have to turn before you see land on the far side of the Pacific. Water covers about seventy one percent of this planet. Now imagine a line from the center of Earth through the place you want to visit. From the ground, that line points straight up. Your horizon runs all the way around you at right angles to it. Think about someone standing on the far side of this globe. Their feet point toward yours, but the sky overhead is an entirely different half of the universe. When you are ready, go to the next stop. Look down as we arrive.',
    source: 'https://science.nasa.gov/earth/facts/',
  },
  {
    scene: 'home-sky',
    title: 'Back under the sky',
    demo: 'figures',
    discovery:
      'These lines trace imagined figures. Find a triangle of stars. The stars can look close together here even when one is much farther away than the others.',
    line: 'Look up. Your site and sky time set which worlds are above the horizon. Try finding one we passed. Choose a light to fly back out.',
    listen:
      'Take a slow turn. The ground is an illustration. The sky is calculated for the observing site, using the current time or the next deep twilight when available. Some lights are enlarged so you can find them. Remember the flash we sent from the Sun? By the time that flash reached Neptune, it had already passed Earth hours earlier. Think of how many different skies we crossed just by changing where we stood. Which of those worlds would you like to see again? You can ask Stella what is up, or explore on your own. Before you leave, try drawing a picture between a few stars. Then use the connected dots to see how other people joined them. How different is your picture?',
    source: 'https://science.nasa.gov/skywatching/',
  },
] as const;

export type HomeStop = (typeof homeChapters)[number]['scene'];
export function isHomeStop(scene?: string | null): scene is HomeStop {
  return homeChapters.some((s) => s.scene === scene);
}
export function homeWorld(scene: HomeStop) {
  return scene.slice(5);
}
export function homePath(scene: HomeStop) {
  return (scene === 'home-sky' ? '/' : '/planets/' + homeWorld(scene)) + '?stop=' + scene;
}
