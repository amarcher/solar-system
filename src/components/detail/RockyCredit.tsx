import { rocks, terrainSource, type RockyWorld } from '../../features/pilot/rockyWorld';

export function RockyCredit({ id }: { id: RockyWorld }) {
  const { url, detail } = rocks[id];
  return (
    <>
      {terrainSource(id)} The {detail}, colors and sky are an artist’s impression.{' '}
      <a href={url} target="_blank" rel="noreferrer">
        Elevation data
      </a>
    </>
  );
}
