import type { NewsItem } from '../../voice/news';

// NASA's 1638 × 2048 rendition, unmodified. The two cameras worked on
// different sols. Neither date is the mission milestone or release date.
// https://www.nasa.gov/wp-content/uploads/2026/12/1-pia26844-curiosity-selfie-.jpg?resize=1638,2048
// https://www.nasa.gov/wp-content/uploads/2026/12/1-pia26844-curiosity-selfie-.jpg?resize=480,600
export const selfieReport: NewsItem = {
  archived: 'curiosity-selfie',
  link: 'https://www.nasa.gov/missions/mars-science-laboratory/curiosity-rover/nasas-curiosity-mars-rover-becomes-longest-operating-surface-mission/',
  published: '2026-12-23',
  title: 'Curiosity marks a Mars record with a selfie',
  excerpt: 'On mission sol 5,112, Curiosity passed Opportunity’s record for days working on Mars. Look behind the dusty rover for Cordillera, a rocky butte in Valle Grande.',
};

export const selfieSpots = {
  mast: { x: .365, y: .248, name: 'Camera mast' },
  wheel: { x: .573, y: .702, name: 'Front wheel' },
  butte: { x: .18, y: .202, name: 'Cordillera' },
  rim: { x: .71, y: .221, name: 'Gale Crater rim' },
};

export const selfie = {
  instrument: 'mahli',
  label: 'Curiosity · Valle Grande',
  src: '/scenes/curiosity-selfie.jpg',
  credit: 'NASA/JPL-Caltech/MSSS · PIA26844',
  source: selfieReport.link,
  title: 'Curiosity’s selfie',
  alt: 'A dusty Curiosity rover in front of the layered slopes of Cordillera, with Gale Crater’s rim in the haze.',
  notes: 'Curiosity moved its arm between 57 MAHLI pictures on December 11, 2026. Mastcam filled in the upper landscape on December 17. The team stitched the views together and adjusted the colors for Earth daylight.',
  aspect: 1638 / 2048,
  photograph: true,
  spots: selfieSpots,
} as const;

export const selfieOffer = 'Offer “show me the selfie” for Curiosity’s actual photograph in Valle Grande.';
export const selfieBridge = 'This earlier May 2025 panorama looks across Valle Grande toward Cordillera. The December 2026 selfie shows the rover with Cordillera behind it from a different spot. Offer “back to the selfie”.';
export const selfieBrief = 'Curiosity’s selfie on Mars. ' + selfie.notes +
  ' The first 57 frames came from the camera at the end of the arm. December 23 was the record and publication date. Offer “find the mast”, “show the wheel”, “find Cordillera”, “show the crater rim” or “show the panorama” for a different view from May 2025. ' + selfie.credit;

export function selfieCommand(message: string, context: boolean) {
  const q = message.toLowerCase().trim().replace(/[.!?]+$/, '').replace(/’/g, "'")
    .replace(/^(?:hey )?stella,? /, '').replace(/^(?:can|could|would) (?:you|we|i) /, '').replace(/^please /, '');
  const subject = q.replace(/^(?:show|open|see|find|zoom in on|look at|back to|go back to) (?:me |us )?(?:the )?/, '');
  if (/^(?:mars )?curiosity(?:'s)? (?:rover )?selfie$/.test(subject)) return 'full';
  if (!context) return;
  if (/^(?:selfie|rover selfie|full (?:photo|image|selfie)|zoom out|pull back)$/.test(subject)) return 'full';
  if (/^(?:camera |rover )?mast$/.test(subject)) return 'mast';
  if (/^(?:front )?wheels?$/.test(subject)) return 'wheel';
  if (/^(?:cordillera|butte)$/.test(subject)) return 'butte';
  if (/^(?:gale )?(?:crater )?rim$/.test(subject)) return 'rim';
  if (/^(?:(?:earlier |curiosity's )?panorama|view from the rover)$/.test(subject)) return 'rover';
}
