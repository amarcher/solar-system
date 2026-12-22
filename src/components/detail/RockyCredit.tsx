import { marsSkySource } from '../../features/pilot/marsSky';
import { melasSource } from '../../features/pilot/melas';
import { rocks, terrainSource, type RockyWorld } from '../../features/pilot/rockyWorld';

export function RockyCredit({ id }: { id: RockyWorld }) {
  const { url, detail } = rocks[id];
  return (
    <>
      {id === 'mars' && (
        <>
          The Mars maps show{' '}
          <a href={melasSource} target="_blank" rel="noreferrer">
            Melas Chasma
          </a>{' '}
          in Valles Marineris and the{' '}
          <a href="https://science.nasa.gov/photojournal/olympus-mons-summit/" target="_blank" rel="noreferrer">
            Olympus Mons summit
          </a>. Morning light and spin are staged. See NASA’s{' '}
          <a href={marsSkySource} target="_blank" rel="noreferrer">Martian skies</a>.{' '}
        </>
      )}
      {terrainSource(id)} The {detail}, colors and sky are an artist’s impression.{' '}
      <a href={url} target="_blank" rel="noreferrer">
        Elevation data
      </a>
    </>
  );
}
