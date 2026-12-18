import { melasSource } from '../../features/pilot/melas';
import { rocks, terrainSource, type RockyWorld } from '../../features/pilot/rockyWorld';

export function RockyCredit({ id }: { id: RockyWorld }) {
  const { url, detail } = rocks[id];
  return (
    <>
      {id === 'mars' && (
        <>
          The Mars terrain flight starts at{' '}
          <a href={melasSource} target="_blank" rel="noreferrer">
            Melas Chasma
          </a>{' '}
          in Valles Marineris. Morning light and spin are staged.{' '}
        </>
      )}
      {terrainSource(id)} The {detail}, colors and sky are an artist’s impression.{' '}
      <a href={url} target="_blank" rel="noreferrer">
        Elevation data
      </a>
    </>
  );
}
