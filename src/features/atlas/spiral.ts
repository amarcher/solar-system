// AVM in NASA's MIRI PNG. The reference width is 2037 pixels while the
// distributed PNG is 2026 pixels wide. Treat placement as approximate.
export const spiral = {
  telescope: 'Webb',
  label: 'NGC 1365 · Webb',
  ra: 53.38900335391,
  dec: -36.14598108747,
  width: 2026 * 0.0000308073,
  ratio: 1343 / 2026,
  roll: (-175.50148187072 * Math.PI) / 180,
  src: '/scenes/ngc1365.png',
  source: 'https://science.nasa.gov/asset/webb/ngc-1365-miri-image/',
  credit: 'NASA, ESA, CSA, Janice Lee (NSF’s NOIRLab) · Processing by Alyssa Pagan (STScI)',
};
export const spiralOffer =
  'Offer “show me the Webb image” for a separate 2022 infrared observation of the same galaxy. The original APOD photograph is only on NASA’s page.';
export const spiralBrief =
  'Webb observed NGC 1365 on August 13, 2022. This separate MIRI image was released February 16, 2023. Colors represent infrared filters. Young stars light up dust and carve bubbles in the spiral arms. The black hole itself is unresolved.';
export const spiralSpots = [
  {
    x: 1351 / 2026 - 0.5,
    y: (826 - 1343 / 2) / 2026,
    name: 'Galaxy center',
    brief: 'The bright center lies along the bar. The black hole itself is unresolved.',
  },
  {
    x: 609 / 2026 - 0.5,
    y: (691 - 1343 / 2) / 2026,
    name: 'Spiral arm',
    brief:
      'Trace the thin shells around darker cavities in this arm. Young stars release energy into nearby gas and dust.',
  },
];
export function spiralRequest(text: string) {
  const target = text
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:you|we) /, '')
    .replace(/^(?:please )?(?:find|show me|see|mark|point out|where is|locate|zoom in on) (?:the )?/, '');
  if (/^(?:(?:galaxy|galactic) )?(?:cent(?:er|re)|core|nucleus)$/.test(target)) return 0;
  if (/^(?:spiral arm|bubbles|shells|dust shells)$/.test(target)) return 1;
}
