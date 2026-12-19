// Approximate centered dipole. Jupiter's actual field has higher-order terms.
// The tilt is shown in the plane of the display, not at a measured longitude.
export const fieldSource =
  'https://radiojove.gsfc.nasa.gov/education/educationalcd/Posters%26Fliers/FactSheets/JupiterFactSheet.pdf#page=3';
export const fieldNote =
  'The blue arcs sketch a simple dipole tilted about 10° from the spin axis. Jupiter’s real field is more complex.';
export const tilt = (9.6 * Math.PI) / 180;
export const flattening = 0.935;
export function fieldPoint(shell: number, longitude: number, latitude: number) {
  const c = Math.cos(latitude),
    r = shell * c * c;
  const x = r * c * Math.cos(longitude),
    z = r * c * Math.sin(longitude),
    y = r * Math.sin(latitude);
  return [x * Math.cos(tilt) - y * Math.sin(tilt), y * Math.cos(tilt) + x * Math.sin(tilt), z];
}
