// A camera path traced in the 2746 × 2687 unannotated PIA17655 plate.
// Coordinates refer to the point under the center of the frame. This
// perspective illustration makes no inference about heights or distances.
export const surveyDuration = 32;
export const surveyStart = {x: 1918 / 2746, y: 2015 / 2687, zoom: 8};
const stops = [
  [1918,2015,8], [1886,1954,10], [1906,1895,11], [1886,1825,10],
  [1847,1765,9], [1864,1692,10], [1854,1610,11], [1811,1542,10], [1858,1455,8],
];

export function surveyPose(seconds: number) {
  // Ease only the ends. A continuous cubic through intermediate points
  // avoids stopping, snapping or changing speed abruptly at each island.
  const t = Math.min(1,Math.max(0,seconds / surveyDuration));
  const ramp = 2 / surveyDuration;
  const out = 1 - t;
  const travel = t < ramp ? t*t / (2*ramp)
    : out < ramp ? 1-ramp-out*out/(2*ramp)
    : t-ramp/2;
  const u = (stops.length - 1) * travel / (1-ramp);
  const i = Math.min(stops.length-2, Math.floor(u));
  const f = u-i;
  const coordinate = (k: number) => {
    const a = stops[Math.max(0,i-1)][k], b = stops[i][k];
    const c = stops[i+1][k], d = stops[Math.min(stops.length-1,i+2)][k];
    return b + .5*f*(c-a + f*(2*a-5*b+4*c-d + f*(3*(b-c)+d-a)));
  };
  return {x:coordinate(0)/2746, y:coordinate(1)/2687, zoom:coordinate(2)};
}
export const surveyLine = Array.from({length:129},(_,i)=>{
  const p=surveyPose(i*surveyDuration/128);
  return p.x*2746+','+p.y*2687;
}).join(' ');
