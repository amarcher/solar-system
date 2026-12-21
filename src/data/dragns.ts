export const detectorReport = {
  link: 'https://science.nasa.gov/directorates/smd/nasas-dragonfly-gears-up-to-probe-titan-element-by-element/',
  excerpt: 'Engineers on Earth installed DraGNS on Dragonfly. The instrument will compare the mix of elements in the ground at different stops on Titan, helping scientists choose where to collect samples.',
};
export const detectorOffer = 'Offer “show me the detectors” for an illustrated view of DraGNS on Dragonfly.';
export const detectorOpening = 'Opening a Dragonfly model with an illustration of DraGNS. Wait for confirmation.';
export function detectorRequest(message: string) {
  return /^(?:stella,? )?(?:(?:can|could|would) (?:you|we) )?(?:please )?(?:show(?: me| us)?|see|inspect|highlight) (?:(?:the|that|this|its|dragonfly['’]s) )?(?:dragns|detectors?|instrument|spectrometers?|how (?:it|dragonfly) studies the ground)(?: please)?[.!?]?$/i.test(message.trim());
}
