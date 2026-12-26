import { selfie } from '../features/curiosity/selfie';
import { JournalButton } from '../features/journal/access';
import { romanViews } from './romanViews';
import { storyPhoto } from '../features/atlas/targets';
import { headlinePage, pageSize } from './headlines';
import { ObservationClip } from './ObservationClip';
import { auroraPhoto } from '../features/pilot/auroraPhoto';
import { archiveHint, storyArchive } from './storyArchive';
import { newsFilter } from './newsTopic';
import { ScenePreview } from '../features/pilot/ScenePreview';
import { useScenePreview } from '../features/pilot/useScenePreview';
import { useStorySwipe } from './useStorySwipe';
import { Terra } from './TerraComparison';
import { marsPlate, earthsetPlate, haumeaPlate } from './imagePlates';
import { ImagePlate } from '../features/curiosity/OdysseyPlate';
import { odyssey } from '../features/curiosity/odyssey';
import { Curiosity } from '../features/curiosity/Curiosity';
import { ClipperEarth } from './ClipperEarth';
import { goldInfrared, goldVisible } from './escapade';
import { clipperImage } from './clipper';
import { mosaicFor } from '../features/atlas/mosaics';
import { useEffect, useRef } from 'react';
import type { useNewsReader } from './useNewsReader';
import './NewsReader.css';

function StoryModel({ id, open }: { id: 'voyager' | 'bennu' | 'inside-io' | 'titan'; open: () => void }) {
  const preview = useScenePreview();
  const action = id === 'titan' ? 'See how DraGNS works' : id === 'inside-io' ? 'Look inside Io' : id === 'voyager' ? 'Send a signal to Voyager' : 'Explore Bennu in 3D';
  return (
    <button
      type="button"
      className="news-reader__model"
      aria-label={action}
      {...preview.events(id)}
      onClick={open}
    >
      <ScenePreview id={id} playing={preview.playing} />
      <span>
        {action} ↗
        <small>{id === 'titan' ? 'Illustration · NASA Dragonfly model' : id === 'inside-io' ? 'Illustrated cutaway' : id === 'voyager' ? 'Model · NASA VTAD' : '3D shape · NASA SVS / OSIRIS-REx / CSA / York University'}</small>
      </span>
    </button>
  );
}

export function NewsReader({
  guide,
  news,
  talk,
  hangUp,
}: {
  guide?: React.ReactNode;
  talk?: () => void;
  hangUp?: () => void;
  news: ReturnType<typeof useNewsReader>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const { reader, step, close } = news;
  const multiple = (reader?.items?.length ?? 0) > 1;
  const swipe = useStorySwipe(multiple ? String(reader?.headlines) + reader?.items?.[reader.index]?.link : undefined, step);
  if (!reader) return null;
  const { items, index } = reader;
  const current = items?.[index];
  const comparing = reader.split !== undefined;
  const worlds = news.isAurora ? [] : news.worlds;
  const photo = news.release && mosaicFor(news.release.id);
  return (
    <dialog
      ref={ref}
      className={
        reader.terra
          ? 'news-reader news-reader--terra'
          : reader.panorama || reader.selfie || reader.odyssey || reader.earthset || reader.haumea
            ? 'news-reader news-reader--mars'
            : comparing
              ? 'news-reader news-reader--clipper'
              : 'news-reader'
      }
      aria-label="NASA news"
      onCancel={(e) => {
        e.preventDefault();
        news.back();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (reader.clip || comparing || reader.terra || reader.panorama || reader.selfie || reader.odyssey || reader.earthset || reader.haumea) return;
        if (e.key === 'ArrowRight') step(1);
        if (e.key === 'ArrowLeft') step(-1);
      }}
    >
      {guide}
      {reader.clip ? (
        <ObservationClip control={news.clipControl} report={news.clipStatus} talk={talk} hangUp={hangUp} back={news.back} />
      ) : reader.terra ? (
        <Terra
          onFailure={news.terraUnavailable}
          pose={reader.terra}
          change={news.compareTerra}
          back={news.back}
          talk={talk}
          hangUp={hangUp}
        />
      ) : reader.panorama ? (
        <Curiosity jezero={news.jezero} startAt={reader.selfie ? 'cordillera' : undefined}
          backLabel={reader.odyssey ? 'Back to Odyssey' : reader.selfie ? 'Back to selfie' : undefined} key={reader.panorama.id} talk={talk} view={reader.panorama} back={news.back} hangUp={hangUp} />
      ) : reader.earthset ? (
        <ImagePlate key="earthset" image={earthsetPlate} focus={reader.earthset.focus} change={news.openEarthset}
          backLabel={reader.earthset.fromMoon ? 'Back to the Moon' : undefined} replay={()=>news.openOrion()} report={news.earthsetLoaded} failed={reader.earthset.status==='failed'} back={news.back} talk={talk} hangUp={hangUp}/>
      ) : reader.haumea ? (
        <ImagePlate key="haumea" image={haumeaPlate} focus={reader.haumea.focus} change={news.openHaumea}
          report={news.haumeaLoaded} failed={reader.haumea.status==='failed'} back={news.back} talk={talk} hangUp={hangUp}/>
      ) : reader.selfie ? (
        <ImagePlate key="selfie" image={selfie} focus={reader.selfie.focus} change={news.openSelfie} rover={news.openCuriosity}
          report={news.selfieLoaded} failed={reader.selfie.status==='failed'} back={news.back} talk={talk} hangUp={hangUp}/>
      ) : reader.odyssey ? (
        <ImagePlate key="odyssey" image={marsPlate} fromMars={reader.odyssey.fromMars} focus={reader.odyssey.focus} change={news.openOdyssey} rover={news.openCuriosity}
          report={news.odysseyLoaded} failed={reader.odyssey.status==='failed'} back={news.back} talk={talk} hangUp={hangUp}/>
      ) : reader.split !== undefined ? (
        <ClipperEarth
          key={news.gold ? 'gold' : 'clipper'}
          gold={news.gold}
          failed={reader.splitFailed}
          onFailure={news.comparisonUnavailable}
          split={reader.split}
          compare={news.compare}
          back={news.back}
          hangUp={hangUp}
        />
      ) : (
        <section className="news-reader__stories">
          <header>
            <strong>{current?.archived ? 'NASA archive' : 'NASA'}</strong>
            {current && reader.feed && reader.topic && !reader.period && (
              <button type="button" className="news-reader__filter" aria-label="All stories"
                title="All stories" onClick={news.allStories}>
                {newsFilter(reader.topic, reader.period)} ×
              </button>
            )}
            {current && !reader.headlines && (
              <time dateTime={current.published}>
                {new Date(current.published).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  timeZone: 'UTC',
                })}
              </time>
            )}
            {current?.archived && !reader.headlines && <JournalButton target={{story:current.archived}} />}
            {hangUp && (
              <button
                type="button"
                className="news-reader__hangup"
                aria-label="End conversation"
                title="End conversation"
                onClick={hangUp}
              >
                <svg width="22" height="22" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M2 12Q12 2 22 12L20 16L15 14V11Q12 10 9 11V14L4 16Z" />
                </svg>
              </button>
            )}
            <button type="button" aria-label="Close news" onClick={close}>
              ×
            </button>
          </header>
          {current && reader.feed && reader.period && (
            <button type="button" className="news-reader__period" aria-label="All stories"
              title="All stories" onClick={news.allStories}>
              {newsFilter(reader.topic, reader.period)}
              <span aria-hidden="true">×</span>
            </button>
          )}
          <div className={multiple ? 'news-reader__deck' : undefined} aria-live="polite" aria-atomic="true" {...swipe}>
            {reader.headlines && items ? (
              <ol className="news-reader__headlines">
                {items.slice(index, index + pageSize).map((item, i) => {
                  const thumb = storyPhoto(item.link)?.preview;
                  return <li key={item.link}>
                    <button type="button" onClick={() => news.chooseHeadline(index+i)}>
                      <span>{i+1}</span>
                      {thumb && <img src={thumb} alt="" draggable={false} />}
                      <span><time dateTime={item.published}>{item.published}</time>{item.title}</span>
                    </button>
                  </li>;
                })}
              </ol>
            ) : current ? (
              <>
                {news.debut && (
                  <div className="news-reader__roman" role="group" aria-label="Roman first images">
                    {romanViews.map(view => {
                      const video = view.id === 'beta-carinae';
                      return <button key={view.id} type="button" onClick={()=>news.selectRoman(view.id)}
                        aria-label={(video ? 'Play ' : 'Explore ')+view.label}>
                        {video ? <video muted playsInline preload="metadata" src={view.src} aria-hidden="true"/>
                          : <img src={view.src} alt="" draggable={false}/>}
                        <span>{video ? '▶  '+view.label+' · 8 s' : view.label}</span>
                      </button>;
                    })}
                  </div>
                )}
                {news.beta && (
                  <button type="button" className="news-reader__sequence" aria-label="Play Roman coronagraph sequence" onClick={news.openClip}>
                    <video className="roman-preview" muted playsInline preload="metadata" src="/scenes/beta-carinae.mp4#t=0.15" aria-hidden="true" />
                    <span>▶ Roman · 8 s<small>NASA, JPL, Caltech/IPAC, STScI</small></span>
                  </button>
                )}
                {news.isCassini && (
                  <button type="button" className="news-reader__model" onClick={news.openTitanImage}
                    aria-label="See Cassini’s reflection on Kraken Mare">
                    <img src="/scenes/PIA18432.jpg" alt="" />
                    <span>See the glint ↗<small>NASA / JPL-Caltech / Univ. Arizona / Univ. Idaho</small></span>
                  </button>
                )}
                {news.isDragonfly && (
                  <button type="button" className="news-reader__model" onClick={news.openTitanImage}
                    aria-label="Open Dragonfly landing map">
                    <img src="/scenes/ahmakiq.webp" alt="" draggable={false} />
                    <span>Landing map ↗<small>NASA / Jason Barnes</small></span>
                  </button>
                )}
                {news.isPole && (
                  <button type="button" className="news-reader__model" onClick={news.openPole} aria-label="Explore Shackleton crater">
                    <img src="/scenes/shackleton.webp" alt="" />
                    <span>Shackleton crater ↗<small>Simulated sunlight · LRO terrain</small></span>
                  </button>
                )}
                {news.isAurora && (
                  <button type="button" className="news-reader__model" onClick={news.openAurora} aria-label="Open Ganymede’s aurora model">
                    <img src={auroraPhoto.src} alt={auroraPhoto.description} />
                    <span>Watch the auroras ↗<small>{auroraPhoto.credit}</small></span>
                  </button>
                )}
                {news.isDetector && <StoryModel id="titan" open={news.openDetector} />}
                {news.isJuno && <StoryModel id="inside-io" open={news.openIo} />}
                {news.isVoyager && <StoryModel id="voyager" open={news.openVoyager} />}
                {news.isBennu && <StoryModel id="bennu" open={() => news.openBennu()} />}
                {news.isTerra && (
                  <button
                    type="button"
                    className="news-reader__comparison"
                    aria-label="Compare Terra’s Gulf Coast images"
                    onClick={() => news.compareTerra()}
                  >
                    <img src="/scenes/terra/preview.jpg" alt="Gulf Coast seen by Terra" />
                    <span>2000 ↔ 2026 · NASA Earth Observatory / Lauren Dauphin</span>
                  </button>
                )}
                {news.isEarthset && (
                  <button type="button" className="news-reader__photo" aria-label="Explore Earthset" onClick={()=>news.openEarthset()}>
                    <img src="/scenes/earthset-preview.jpg" alt={earthsetPlate.alt} />
                    <span>Earthset · Artemis II ↗</span>
                  </button>
                )}
                {news.isHaumea && (
                  <button type="button" className="news-reader__photo" aria-label="Explore Haumea’s interior" onClick={()=>news.openHaumea()}>
                    <img src={haumeaPlate.src} alt={haumeaPlate.alt} />
                    <span>Inside Haumea · Artist’s concept ↗</span>
                  </button>
                )}
                {news.isSelfie && (
                  <button type="button" className="news-reader__photo" aria-label="Open Curiosity’s selfie" onClick={()=>news.openSelfie()}>
                    <img src="/scenes/curiosity-selfie-preview.jpg" style={{ objectPosition: '50% 26%' }} alt={selfie.alt} />
                    <span>Curiosity · Valle Grande ↗</span>
                  </button>
                )}
                {news.isOdyssey && (
                  <button type="button" className="news-reader__photo" aria-label="Open Odyssey images" onClick={()=>news.openOdyssey()}>
                    <img src={odyssey.src} alt="Odyssey’s last views of Mars" />
                    <span>THEMIS · Mars ↗</span>
                  </button>
                )}
                {news.isCuriosity && (
                  <div className="news-reader__rovers">
                  <button type="button" className="news-reader__photo" aria-label="Open Perseverance panorama" onClick={news.openPerseverance}>
                    <img src="/scenes/perseverance.webp" alt="Singing Canyon on Mars" />
                    <span>Perseverance ↗</span>
                  </button>
                  <button
                    type="button"
                    className="news-reader__photo"
                    aria-label="Open Curiosity panorama"
                    onClick={news.openCuriosity}
                  >
                    <img src="/scenes/curiosity.webp" alt="Mishe Mokwa on Mars" />
                    <span>Curiosity ↗</span>
                  </button>
                  </div>
                )}
                {news.gold && (
                  <button type="button" className="news-reader__comparison news-reader__gold"
                    aria-label="Compare visible and infrared images of Earth" onClick={() => news.compare(50)}>
                    <img src={goldInfrared} alt="" />
                    <img src={goldVisible} alt="" />
                    <span>VISIONS · ESCAPADE</span>
                  </button>
                )}
                {news.isPlumeStory && (
                  <div className="news-reader__plumes">
                    <button type="button" className="news-reader__model" onClick={() => news.openPlumeStudy()}
                      aria-label="Open Cassini’s photograph of Enceladus">
                      <img src="/textures/cassini/PIA14599.jpg" alt="" draggable={false} />
                      <span>Cassini ↗<small>PIA14599</small></span>
                    </button>
                    <button type="button" className="news-reader__model" onClick={() => news.openPlumeStudy('model')}
                      aria-label="Explore the plume model">
                      <img src="/scenes/enceladus.jpg" alt="" draggable={false} />
                      <span>Ice jets ↗<small>3D illustration</small></span>
                    </button>
                  </div>
                )}
                {news.isGaia && <button type="button" className="news-reader__model" onClick={news.openDance}
                  aria-label="Explore Gaia star motion">
                  <img style={{objectFit:'cover'}} src="/scenes/gaia.webp" alt="" draggable={false}/>
                  <span>▶ Star dance<small>Gaia DR3 · Motion magnified</small></span>
                </button>}
                {news.isSunset && <button type="button" className="news-reader__model" onClick={news.openSunsets}
                  aria-label="A year of sunsets">
                  <img style={{ objectFit: "cover" }} src="/scenes/sunsets.jpg" alt="" draggable={false} />
                  <span>▶ A year of sunsets{news.northern && ' at 60° N'}<small>Calculated directions · Illustrated coast</small></span>
                </button>}
                {news.clipper && <button type="button" className="news-reader__flyby" onClick={news.openFlyby}
                  aria-label="Replay Europa Clipper’s Earth flyby">↗ Earth flyby</button>}
                {news.clipper && (
                  <button
                    type="button"
                    className="news-reader__comparison"
                    aria-label="Compare infrared images of Earth"
                    onClick={() => news.compare(50)}
                  >
                    <img src={clipperImage} alt="" />
                    <span>NASA/JPL-Caltech/ASU</span>
                  </button>
                )}
                {photo && news.release && (
                  <button
                    className="news-reader__photo"
                    aria-label={'Open ' + photo.label}
                    type="button"
                    onClick={news.showRelease}
                  >
                    <img src={news.release.preview} alt="" />
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    >
                      <path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6" />
                    </svg>
                    <span>{'related' in news.release ? 'Webb · Infrared · 2022' : photo.credit}</span>
                  </button>
                )}
                <h2>
                  <a target="_blank" rel="noreferrer" href={current.link}>
                    {current.title}<span aria-hidden="true">&nbsp;↗</span>
                  </a>
                </h2>
                {current.excerpt && <p>{current.excerpt}</p>}
                {current.archived && (
                  <button type="button" className="news-reader__visit" onClick={() => news.open()}>
                    Check latest news
                  </button>
                )}
                {reader.question && <p>{reader.question}</p>}
                {news.field && (
                  <button className="news-reader__map" type="button" onClick={news.locate}>
                    ◎ Find {news.field.name}
                  </button>
                )}
                {worlds.map((world) => (
                  <button
                    type="button"
                    className="news-reader__visit"
                    key={world.id}
                    onClick={() => {
                      news.explore(world);
                    }}
                  >
                    Explore {world.name}
                  </button>
                ))}
              </>
            ) : reader.missing ? (
              <>
                <p>No match for {newsFilter(reader.topic, reader.period)} in the latest NASA reports.</p>
                <button className="news-reader__visit" type="button" onClick={news.allStories}>
                  All stories
                </button>
              </>
            ) : items ? (
              <>
                <p>Recent reports are unavailable.</p>
                <button className="news-reader__visit" type="button" onClick={() => news.open(reader.topic, reader.period)}>
                  Try again
                </button>
              </>
            ) : (
              <p>Checking NASA reports…</p>
            )}
            {items && !items.length && storyArchive().length > 0 && (
              <button type="button" className="news-reader__archive" aria-label="NASA archive" onClick={() => news.browseStories()}>
                <span aria-hidden="true">
                  <img src="/scenes/northern-coalsack.jpg" alt="" />
                  <img src="/scenes/curiosity.webp" alt="" />
                  <img src="/scenes/bennu.webp" alt="" />
                </span>
                NASA archive{archiveHint(reader.topic) && (reader.topic === 'Enceladus' ? ' · Cassini (2012)' : reader.topic === 'Ganymede' ? ' · Hubble (2015)' : /^(Io|Juno)$/i.test(reader.topic ?? '') ? ' · Juno (2024)' : /^(Cassini|Kraken Mare)$/i.test(reader.topic ?? '') ? ' · Cassini (2014)' : ' · Dragonfly (2026)')} <span aria-hidden="true">→</span>
              </button>
            )}
          </div>
          {items && items.length > (reader.headlines ? pageSize : 1) && (
            <footer>
              <button type="button" aria-label={reader.headlines ? 'Previous headlines' : 'Previous story'} onClick={() => step(-1)}>
                ←
              </button>
              {reader.headlines ? (
                <span>{index+1}–{Math.min(items.length,index+pageSize)} / {items.length}</span>
              ) : reader.feed ? (
                <button type="button" className="news-reader__list" aria-label="Browse headlines"
                  onClick={() => news.showHeadlines(headlinePage(index,items.length))}>
                  <svg width="17" height="17" viewBox="0 0 18 18" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <path d="M1 4h2m3 0h11M1 9h2m3 0h11M1 14h2m3 0h11"/>
                  </svg>
                  {index + 1} / {items.length}
                </button>
              ) : <span>{index + 1} / {items.length}</span>}
              <button type="button" aria-label={reader.headlines ? 'Next headlines' : 'Next story'} onClick={() => step(1)}>
                →
              </button>
            </footer>
          )}
        </section>
      )}
    </dialog>
  );
}
