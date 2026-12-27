import { selfieCommand, selfieOffer, selfieReport } from '../features/curiosity/selfie';
import { plumeStoryRequest, plumeStoryView, plumeEvidence, plumeOffer } from '../voice/enceladusStory';
import { gaiaReport } from '../data/gaia';
import { gaiaOffer, gaiaRequest } from '../features/gaia/model';
import { earthsetCommand, earthsetOffer, earthsetReport } from '../data/earthset';
import { haumeaCommand, haumeaOffer, haumeaReport } from '../data/haumea';
import { odysseyCommand, odysseyOffer, odysseyReport } from '../features/curiosity/odyssey';
import { spiralOffer } from '../features/atlas/spiral';
import { spiralReport } from '../data/ngc1365';
import { asksPerseverance } from '../features/curiosity/singing';
import { romanChoices, romanFirst, romanChoice, requestsRomanViews } from '../voice/romanViews';
import { headlineBrief, headlinePage, headlineTurn, refineHeadlines } from '../voice/headlines';
import { marsCommand, marsReport } from '../features/curiosity/mars';
import { bennuReport } from '../data/bennu';
import { bennuCommand, sampleRequest } from '../features/bennu/model';
import { solargraphReport, sunsetReport } from '../data/sunsets';
import { northernRequest, solargraphOffer, sunsetOffer, sunsetRequest } from '../features/sunsets/model';
import { flybyRequest } from '../features/clipper/model';
import { goldCommand, goldDates, goldReport } from '../voice/escapade';
import { clipperCommand, clipperReport } from '../voice/clipper';
import { terraReport, terraDates, terraCommand, terraDateQuestion } from '../voice/terra';
import { betaReport, coronagraphRequest } from '../voice/coronagraph';
import { releasePhotoRequest, reportImage, storyPhoto } from '../features/atlas/targets';
import { voyagerReport } from '../data/voyager';
import { voyagerRequest } from '../features/voyager/model';
import { newsTopic, selectReports, noReport, newsFilter, newsQuery, publicationBrief, type PublicationWindow } from '../voice/newsTopic';
import { auroraStoryRequest, auroraModelRequest, auroraOpening, auroraOffer } from '../data/ganymedeAurora';
import { detectorReport, detectorOffer, detectorRequest, detectorOpening } from '../data/dragns';
import { junoStoryRequest, junoEvidence, junoCutaway, junoOffer, junoOpening } from '../voice/junoStory';
import { glintAnswer, cassiniStoryRequest, reflectionRequest, cassiniOffer, cassiniOpening, archiveHint, dragonflyStoryRequest, landingMapRequest, landingOffer, storyArchive, wantsStoryArchive } from '../voice/storyArchive';
import { newsBrief, recentNews, type NewsItem } from '../voice/news';
import { requestShackleton } from '../features/mercury/dawn';
import { polarStory, poleOffer, moonfallAnswer } from '../voice/moonfall';
import { publicationAnswer, newsFollowUp, newsWorlds, returnToReport } from '../voice/newsWorlds';

// One spoken story at a time. Keep the current model in place and never
// open the desktop dialog on top of an immersive session.
export function headsetNews(visit: (id: string) => boolean, load = recentNews, photo?: (id?: string) => boolean) {
  let items: NewsItem[] = [];
  let index = 0;
  let headlines = false;
  let period: PublicationWindow | undefined;
  let snapshot: { all: NewsItem[]; topic?: string } | undefined;
  let offered: ReturnType<typeof newsWorlds> | undefined;
  let archiveTopic: string | undefined;
  let saved: NewsItem[] | undefined;
  let poleOrigin: NewsItem[] | undefined;
  let generation = 0;
  let answer: Promise<string> | undefined;

  function describe() {
    if (headlines && items.length) return publicationBrief(period) + headlineBrief(items,index);
    const story = items[index];
    if (!story) return newsBrief([]) + archiveHint(archiveTopic);
    const names = newsWorlds(story.title, story.excerpt).map((world) => world.name);
    return [
      'Spoken report ' +
        (index + 1) +
        ' of ' +
        items.length +
        '. The model has not moved. No news panel or telescope photo is visible.',
      items.length > 1 ? 'Offer “next story” or “previous story”.' : '',
      polarStory(story) ? poleOffer(story) : '',
      story.archived === 'cassini-plumes' ? plumeOffer : '',
      story.link === gaiaReport.link ? gaiaOffer : '',
      story.link === solargraphReport.link ? solargraphOffer : story.link === sunsetReport.link ? sunsetOffer : '',
      story.archived === 'ganymede-aurora' ? auroraOffer : '',
      story.link === detectorReport.link ? detectorOffer : '',
      story.archived === 'juno-io' ? junoOffer : '',
      story.archived === 'dragonfly' && photo ? landingOffer : '',
      story.archived === 'cassini-glint' && photo ? cassiniOffer : '',
      story.link === earthsetReport.link && photo ? earthsetOffer : '',
      story.link === haumeaReport.link && photo ? haumeaOffer : '',
      story.link === selfieReport.link && photo ? selfieOffer : '',
      story.link === odysseyReport.link && photo ? odysseyOffer : '',
      story.link === marsReport.link && photo ? 'Offer “show me the panorama” to see Mishe Mokwa with Curiosity or “show me Singing Canyon” for Perseverance.' : '',
      story.link === bennuReport.link ? 'Offer “show me Bennu” to inspect the asteroid or “show me the sample site” to see Nightingale.' : '',
      story.link === voyagerReport.link
        ? 'Offer “send a signal to Voyager” to open the interactive model.'
        : '',
      story.link === romanFirst.link && photo ? romanChoices : '',
      names.length ? 'Related models available on request: ' + names.join(', ') + '.' : '',
      story.link === goldReport.link && photo ? goldDates + ' Offer “compare both images” for Gold’s visible and thermal infrared views.' : '',
      story.link === clipperReport.link && photo ? 'Offer “compare both images” to see Earth through Europa Clipper’s thermal camera or “show me the flyby” to see the predicted path.' : '',
      story.link === terraReport.link ? terraDates + (photo ? ' Offer “compare the images” for the two Terra views.' : '') : '',
      photo && story.link === betaReport.link ? 'Offer “play the video” for the NASA coronagraph sequence.' : '',
      photo && story.link === spiralReport.link ? spiralOffer : photo && reportImage(story.link) ? 'Offer “show me the image” for the matching telescope photo.' : '',
      publicationBrief(period) + newsBrief([story]),
    ]
      .filter(Boolean)
      .join(' ');
  }

  function open(topic?: string, dates?: PublicationWindow, list = false) {
    if (!answer) saved = undefined;
    const current = generation;
    return (answer ??= load().then((reports) => {
      if (current !== generation) return 'The visitor moved on. Do not report outdated results.';
      archiveTopic = topic;
      snapshot = reports.length ? { all: reports, topic } : undefined;
      period = dates;
      items = selectReports(reports, topic, period);
      headlines = list && items.length > 1;
      index = 0;
      offered = undefined;
      return reports.length && !items.length ? publicationBrief(period) + noReport(newsFilter(topic, period)) + archiveHint(topic) : describe();
    }));
  }

  function romanTurn(message: string) {
    const debut = !headlines && items[index]?.link === romanFirst.link;
    if (requestsRomanViews(message)) {
      if (!debut) {
        const archive = storyArchive();
        const entry = archive.findIndex((item) => item.link === romanFirst.link);
        if (entry < 0) return;
        photo?.();
        items = archive;
        index = entry;
        period = snapshot = saved = undefined;
        offered = undefined;
        headlines = false;
      }
      return describe();
    }
    const choice = debut && romanChoice(message);
    if (!choice) return;
    if (choice === 'list') return romanChoices;
    if (!photo?.(choice)) return 'That view is unavailable. Stay with the story.';
    saved = items;
    items = [];
    return 'Opening the selected Roman observation. Wait for confirmation. Offer “back to the story”.';
  }

  function begin(message: string, requested: boolean, keep = false, focusId?: string | null) {
    generation++;
    answer = undefined;
    if (gaiaRequest(message)) {
      if (!visit('gaia')) return answer=Promise.resolve('The Gaia model is unavailable here.');
      saved=items.length ? items : saved;
      items=[];
      return answer=Promise.resolve('Opening the Gaia star dance. Wait for the model.'+(saved?' Offer “back to the story”.':''));
    }
    if (northernRequest(message) || sunsetRequest(message)) {
      const north=northernRequest(message) || (items[index]?.link===solargraphReport.link && !/california|santa monica/i.test(message));
      if (!visit(north?'solargraph':'sunsets')) return answer=Promise.resolve('The sunset model is unavailable here.');
      saved=items.length ? items : undefined;
      items=[];
      return answer=Promise.resolve('Opening the illustrated '+(north?'Saint Petersburg':'Santa Monica')+' sunset comparison. Wait for the scene.'+(saved?' Offer “back to the story”.':''));
    }
    const roman = romanTurn(message);
    if (roman) return (answer = Promise.resolve(roman));
    if (snapshot && items.length && /^(?:back to|list) (?:the )?headlines[.!?]?$/i.test(message.trim())) {
      headlines = true;
      offered = undefined;
      index = headlinePage(index, items.length);
      answer = Promise.resolve(describe());
      return answer;
    }
    const plumes = plumeStoryRequest(message);
    const aurora = auroraStoryRequest(message);
    const juno = junoStoryRequest(message);
    const cassini = cassiniStoryRequest(message);
    if (snapshot && !saved) {
      const next = refineHeadlines(message, snapshot.all, items[index], headlines, snapshot.topic, period);
      if (next) {
        archiveTopic = snapshot.topic = next.topic;
        ({ period, items, headlines, index } = next);
        offered = undefined;
        answer = Promise.resolve(items.length ? describe()
          : publicationBrief(period) + noReport(newsFilter(snapshot.topic, period)) + archiveHint(snapshot.topic));
        return answer;
      }
    }
    if (headlines && items.length && !plumes && !aurora && !juno && !cassini && !dragonflyStoryRequest(message)) {
      const action = headlineTurn(message,index,items);
      if (action) {
        if (action.page !== undefined) index = action.page;
        if (action.index !== undefined) {
          headlines = false;
          index = action.index;
        }
        answer = Promise.resolve(action.error ?? describe());
        return answer;
      }
      if (!keep || requested) items = [];
      else if (!newsTopic(message, focusId) && !wantsStoryArchive(message)) return;
    }
    headlines = false;
    if (plumes || aurora || juno || cassini || wantsStoryArchive(message) || dragonflyStoryRequest(message)) {
      photo?.();
      snapshot = undefined;
      period = undefined;
      saved = undefined;
      offered = undefined;
      index = 0;
      items = storyArchive(plumes ? 'Enceladus' : aurora ? 'Ganymede' : cassini ? 'Cassini' : juno ? 'Juno' : dragonflyStoryRequest(message) ? 'Dragonfly' : archiveTopic);
      if (plumes && items[0]?.archived !== 'cassini-plumes') items = [];
      if (aurora && items[0]?.archived !== 'ganymede-aurora') items = [];
      if (cassini && items[0]?.archived !== 'cassini-glint') items = [];
      if (juno && items[0]?.archived !== 'juno-io') items = [];
      if (dragonflyStoryRequest(message) && items[0]?.archived !== 'dragonfly') items = [];
      answer = Promise.resolve(items.length ? describe() : 'No archived stories available for this date.');
      return answer;
    }
    if (saved && returnToReport(message)) {
      if (saved[index]?.archived === 'cassini-plumes') visit('close-plumes');
      else if (saved[index]?.link === detectorReport.link) visit('close-dragns');
      else if (saved === poleOrigin) visit('close-shackleton');
      else photo?.();
      poleOrigin = undefined;
      items = saved;
      saved = undefined;
      offered = undefined;
      answer = Promise.resolve(describe());
      return answer;
    }
    const topic = newsTopic(message, focusId);
    if (requested || topic) {
      photo?.();
      saved = undefined;
      items = [];
      snapshot = undefined;
      return open(topic, newsQuery(message).period, /\bheadlines\b/i.test(message));
    }
    const story = items[index];
    if (!story) {
      if (saved?.[index]?.archived === 'juno-io' && focusId === 'io') {
        const evidence = junoEvidence(message);
        if (evidence) return answer = Promise.resolve(evidence);
      }
      if (!keep && !saved) snapshot = undefined;
      return;
    }
    if (polarStory(story)) {
      const evidence = moonfallAnswer(story, message);
      if (evidence) return answer = Promise.resolve(evidence);
      if (requestShackleton(message, true)) {
        if (!visit('shackleton')) return answer = Promise.resolve('The polar model is unavailable. Stay with the story.');
        poleOrigin = saved = items;
        items = [];
        return answer = Promise.resolve('Opening Shackleton as an illustration of polar lighting. No landing site is implied. Try “Show three days of sunlight”.');
      }
    }
    if (story.archived === 'cassini-plumes') {
      const evidence = plumeEvidence(message);
      if (evidence) return answer = Promise.resolve(evidence);
      const selected = plumeStoryView(message);
      if (selected) {
        if (!visit('plumes-' + selected)) return answer = Promise.resolve('The plume exhibit is unavailable. Stay with the story.');
        saved = items;
        items = [];
        return answer = Promise.resolve('Opening the ' + (selected === 'model' ? 'illustrated plume model.' : 'Cassini observation.') +
          ' Wait for confirmation. Offer “back to the story”.');
      }
    }
    if (story.archived === 'ganymede-aurora' && auroraModelRequest(message)) {
      if (!visit('ganymede')) return answer = Promise.resolve('The aurora model is unavailable. Stay with the story.');
      saved = items;
      items = [];
      return answer = Promise.resolve(auroraOpening);
    }
    if (story.link === detectorReport.link && detectorRequest(message)) {
      if (!visit('dragns')) return answer = Promise.resolve('The model is unavailable here. Stay with the story.');
      saved = items;
      items = [];
      return answer = Promise.resolve(detectorOpening);
    }
    if (story.archived === 'juno-io') {
      const evidence = junoEvidence(message);
      if (evidence) return answer = Promise.resolve(evidence);
      if (junoCutaway(message)) {
        if (!visit('inside-io')) return answer = Promise.resolve('The cutaway is unavailable in this view. Stay with the story.');
        saved = items;
        items = [];
        return answer = Promise.resolve(junoOpening);
      }
    }
    if (story.archived === 'cassini-glint') {
      const evidence = glintAnswer(message);
      if (evidence) return answer = Promise.resolve('Answer in place. ' + evidence);
    }
    if (photo && story.archived === 'cassini-glint' && reflectionRequest(message)) {
      if (!photo('vims')) return Promise.resolve('The Cassini image is unavailable. Stay with the story.');
      saved = items;
      items = [];
      return answer = Promise.resolve(cassiniOpening);
    }
    if (photo && story.archived === 'dragonfly' && landingMapRequest(message)) {
      if (!photo('landingMap')) return Promise.resolve('The landing map is unavailable. Stay with the story.');
      saved = items;
      items = [];
      answer = Promise.resolve('Opening the NASA landing map. Wait for confirmation. Offer “back to the story”.');
      return answer;
    }
    if (photo && story.link === earthsetReport.link && (earthsetCommand(message,false) || releasePhotoRequest(message))) {
      if (!photo('earthset')) return Promise.resolve('Photograph unavailable. Stay with the story.');
      saved = items;
      items = [];
      return answer = Promise.resolve('Opening Earthset photograph. Wait for confirmation.');
    }
    if (photo && story.link === haumeaReport.link && (haumeaCommand(message,true) || releasePhotoRequest(message))) {
      if (!photo('haumea')) return Promise.resolve('Artwork unavailable. Stay with the story.');
      saved = items;
      items = [];
      return answer = Promise.resolve('Opening Haumea artwork. Wait for confirmation.');
    }
    if (photo && story.link === selfieReport.link && (selfieCommand(message,true) || releasePhotoRequest(message))) {
      const rover = selfieCommand(message,true) === 'rover';
      if (!photo(rover ? 'curiosity' : 'curiosity-selfie')) return Promise.resolve('Image unavailable. Stay with the story.');
      saved = items;
      items = [];
      return answer = Promise.resolve(rover ? 'Opening Curiosity’s panorama. Wait for confirmation.' : 'Opening Curiosity’s selfie. Wait for confirmation.');
    }
    if (photo && story.link === odysseyReport.link && (odysseyCommand(message,true) || releasePhotoRequest(message))) {
      const rover = odysseyCommand(message,true) === 'rover';
      if (!photo(rover ? 'curiosity' : 'odyssey')) return Promise.resolve('Image unavailable. Stay with the story.');
      saved = items;
      items = [];
      answer = Promise.resolve(rover ? 'Opening Curiosity’s panorama. Wait for confirmation.' : 'Opening Odyssey images. Wait for confirmation.');
      return answer;
    }
    const singing=asksPerseverance(message);
    if (photo && story.link === marsReport.link && (singing || marsCommand(message,true,false) || releasePhotoRequest(message))) {
      if (!photo(singing?'perseverance':'curiosity')) return Promise.resolve('The panorama is unavailable. Stay with the story.');
      saved = items;
      items = [];
      answer = Promise.resolve(singing?'Opening Perseverance’s panorama. Wait for loading confirmation.':'Opening Curiosity’s panorama. Wait for loading confirmation.');
      return answer;
    }
    if (story.link === bennuReport.link && (bennuCommand(message,true) || sampleRequest(message))) {
      if (!visit(sampleRequest(message) ? 'nightingale' : 'bennu')) return Promise.resolve('The asteroid is unavailable. Stay with the story.');
      saved = items;
      items = [];
      answer = Promise.resolve('Opening the laser model of Bennu. Wait for confirmation.');
      return answer;
    }
    if (story.link === goldReport.link) {
      if (terraDateQuestion(message)) return Promise.resolve(goldDates);
      const split = goldCommand(message, true);
      if (photo && (split !== undefined || releasePhotoRequest(message))) {
        const id = split === 0 ? 'escapade-visible' : split === 100 ? 'escapade-ir' : 'escapade';
        if (!photo(id)) return Promise.resolve('The comparison is unavailable. Stay with the report.');
        saved = items;
        items = [];
        answer = Promise.resolve('Opening the ESCAPADE comparison. Wait for both images to load.');
        return answer;
      }
    }
    if (photo && story.link === clipperReport.link && flybyRequest(message,true)) {
      if (!photo('clipper-flyby')) return Promise.resolve('The flyby is unavailable. Stay with the report.');
      saved = items;
      items = [];
      answer = Promise.resolve('Opening the JPL prediction in the room. Offer “back to the story”.');
      return answer;
    }
    if (photo && story.link === clipperReport.link && (clipperCommand(message, true, false) !== undefined || releasePhotoRequest(message))) {
      if (!photo('clipper-earth')) return Promise.resolve('The scan is unavailable. Stay with the report.');
      saved = items;
      items = [];
      answer = Promise.resolve('Opening the Europa Clipper comparison. Wait for the scan to load.');
      return answer;
    }
    if (story.link === terraReport.link) {
      if (terraDateQuestion(message)) return Promise.resolve(terraDates);
      if (photo && (terraCommand(message, true) || releasePhotoRequest(message))) {
        if (!photo('terra')) return Promise.resolve('The comparison is unavailable. Stay with the report.');
        saved = items;
        items = [];
        answer = Promise.resolve('Opening the Terra comparison. Wait for both images to load.');
        return answer;
      }
    }
    if (photo && (story.link === betaReport.link || story.link === romanFirst.link) && coronagraphRequest(message, true, false) === 'open') {
      if (!photo('beta-carinae')) return Promise.resolve('The video is unavailable. Stay with the report.');
      saved = items;
      items = [];
      answer = Promise.resolve('Opening the NASA sequence. Wait for playback confirmation.');
      return answer;
    }
    if (photo && (releasePhotoRequest(message) || (story.link === spiralReport.link &&
      /^(?:show me|open|see) (?:the )?(?:webb|jwst)(?:['’]s)? (?:image|photo|picture|view)[.!?]?$/i.test(message.trim())))) {
      const image = storyPhoto(story.link);
      if (!image || !photo(image.id))
        return Promise.resolve('No matching telescope photo is available here. Stay with the report.');
      saved = items;
      items = [];
      answer = Promise.resolve('related' in image ? 'Opening the separate 2022 Webb observation. Wait for confirmation.' : 'Opening the matched telescope photo. Wait for loading confirmation.');
      return answer;
    }
    if (story.link === voyagerReport.link && voyagerRequest(message, true)) {
      if (!visit('voyager')) return Promise.resolve('The model is unavailable.');
      saved = items;
      items = [];
      answer = Promise.resolve(
        'Opening Voyager 1. Offer “back to the story” to hear this NASA report again.',
      );
      return answer;
    }
    const date = publicationAnswer(message, story);
    if (date) return answer = Promise.resolve(date);
    const action = newsFollowUp(message, newsWorlds(story.title, story.excerpt), offered);
    offered = undefined;
    if (!action) {
      if (!keep) { items = []; snapshot = undefined; }
      return;
    }
    if (action.delta !== undefined) {
      index = (index + action.delta + items.length) % items.length;
      answer = Promise.resolve(describe());
    } else if (action.target) {
      const target = action.target;
      const opened = visit(target.id);
      if (opened) {
        saved = items;
        items = [];
      }
      answer = Promise.resolve(
        opened
          ? 'Opening a related model of ' +
              target.name +
              '. Offer “back to the story” to hear the same NASA report.'
          : 'The model is unavailable. Keep the current view.',
      );
    } else {
      offered = action.choices;
      answer = Promise.resolve(action.question);
    }
    return answer;
  }
  return { begin, open, viewingEarthset: () => items[index]?.link === earthsetReport.link, viewingHaumea: () => items[index]?.link === haumeaReport.link, viewingSelfie: () => items[index]?.link === selfieReport.link, viewingOdyssey: () => items[index]?.link === odysseyReport.link, viewingCassini: () => items[index]?.archived === 'cassini-glint', viewingDragonfly: () => items[index]?.archived === 'dragonfly', viewingRover: () => items[index]?.link === marsReport.link, viewingBennu: () => items[index]?.link === bennuReport.link, viewingGold: () => items[index]?.link === goldReport.link, viewingClipper: () => items[index]?.link === clipperReport.link, viewingTerra: () => items[index]?.link === terraReport.link, viewingBeta: () => !headlines && (items[index]?.link === betaReport.link || items[index]?.link === romanFirst.link), viewingVoyager: () => items[index]?.link === voyagerReport.link };
}
