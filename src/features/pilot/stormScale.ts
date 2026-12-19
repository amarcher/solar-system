// AS17-148-22727, NASA Apollo 17. Original 1024 px JPEG, measured limb.
// https://svs.gsfc.nasa.gov/vis/a030000/a030600/a030613/blue_marble_apollo_17_19721207_print.jpg
export const blueMarble = {
  src: '/scenes/apollo17-earth.jpg',
  source: 'https://science.nasa.gov/svs/the-blue-marble-from-apollo-17-101/',
  span: 784 / 1024,
};

// Pixel centre in the unmodified 3600 by 1800 OPAL plate.
export const redSpot = { x: 725 / 3600, y: 1128 / 1800 };

// Local cylindrical map approximation at the storm's latitude, using
// mean radii in km from https://ssd.jpl.nasa.gov/planets/phys_par.html.
// Longitude lines converge toward the poles. One Earth diameter spans
// more pixels horizontally than vertically in the raw map.
const latitude = (0.5 - redSpot.y) * Math.PI;
const angularDiameter = 2 * 6371.0084 / 69911;
const longitudeSpan = angularDiameter / (2 * Math.PI * Math.cos(latitude));
const latitudeSpan = angularDiameter / Math.PI;

// All dimensions in the caller's units (CSS pixels or XR metres).
// Both disks stay on the same parallel. Zero travel covers the storm.
export function stormScale(width: number, height: number) {
  const diameter = Math.min(width / 3.32, height * 0.55);
  const travel = diameter * 1.36;
  const stormX = width / 2 - travel / 2;
  const mapWidth = diameter / longitudeSpan;
  const mapHeight = diameter / latitudeSpan;
  return {
    diameter, stormX, travel, mapWidth, mapHeight,
    left: stormX - redSpot.x * mapWidth,
    top: height / 2 - redSpot.y * mapHeight,
  };
}

export function earthSlide(start: number, distance: number, travel: number) {
  return Math.max(0, Math.min(1, start + distance / travel));
}
