import { linkedJourney, routes, type RouteId, type Stop } from './routes';

import { impossibleChapter, impossibleChapters } from './impossible';
import { homePath, isHomeStop } from './home';

export type ChapterLink = { id: RouteId; index: number };

function destination(id: RouteId, scene: Stop) {
  const study=impossibleChapter(scene);
  if(study)return '/planets/'+study.planet+'?'+study.scene+'=1';
  if (id === 'human-footprint') return '/?observation='+scene;
  if (isHomeStop(scene)) return homePath(scene);
  if (id === 'standing-in-shadow') return '/?scene=eclipse&stop='+scene;
  if (id === 'life-of-rings') return '/planets/saturn?stop=' + scene;
  if (scene === 'ice') return '/planets/saturn?rings=1&stop=ice';
  if (scene === 'plumes') return '/planets/saturn/moons/enceladus?plumes=1';
  if (scene === 'enceladus-ocean' || scene === 'europa-ocean') {
    const moon = scene === 'europa-ocean' ? 'jupiter/moons/europa' : 'saturn/moons/enceladus';
    return '/planets/' + moon + '?ocean=1&stop=' + scene;
  }
  return '/planets/' + (scene === 'kraken' ? 'saturn' : 'jupiter') + '?scene=' + scene;
}

// A chapter is a fresh visit. It never carries a viewer's pose, location,
// experiment settings or progress through the scene.
export function chapterPath({ id, index }: ChapterLink) {
  return destination(id, routes[id].chapters[index].scene) + '&journey=' + id;
}

export function readChapter(path: string | null): ChapterLink | undefined {
  if (!path || path.length > 8192) return;
  const [route, search] = path.split('#')[0].split('?');
  const q = new URLSearchParams(search);
  if (q.has('viewpoint')) return;
  const keys = ['journey', 'scene', 'stop', 'rings', 'plumes', 'ocean', 'observation', ...impossibleChapters.map(c=>c.scene)];
  if (keys.some(key => q.getAll(key).length > 1)) return;
  const link = linkedJourney(q, q.get('scene'));
  if (!link) return;
  const scene = routes[link.id].chapters[link.index].scene;
  const [body, query] = destination(link.id, scene).split('?');
  const target = new URLSearchParams(query);
  if (route !== body && !(route === '/' && target.has('scene'))) return;
  if (link.id === 'standing-in-shadow' && !q.has('stop')) target.delete('stop');
  if (link.id === 'life-of-rings' && !q.has('stop')) target.delete('stop');
  // A copied browser address at Pan still launches the parent ice chapter
  // in the headset, where entering the immersive scene requires consent.
  if (link.id === 'outer-worlds' && scene === 'ice' && q.get('pan') === '1') target.delete('rings');
  if (scene === 'plumes' && q.has('stop')) target.set('stop', scene);
  for (const key of keys.slice(1)) {
    if (target.get(key) !== q.get(key)) return;
  }
  return link;
}
