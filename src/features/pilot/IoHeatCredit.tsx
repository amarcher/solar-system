export function IoHeatCredit({ compact = false }: { compact?: boolean }) {
  return (
    <>
      {compact ? (
        <>Marker colors and sizes are enhanced.</>
      ) : (
        <>
          Amber points show 266 volcanic hot spots recorded across Juno flybys. Brightness represents average
          infrared emission at 4.8 μm. Size, color and contrast are enhanced. The historical map stays the
          same in both orbit models.
        </>
      )}{' '}
      <a href="https://doi.org/10.1038/s41550-023-02123-5" target="_blank" rel="noreferrer">
        Davies et al. · Table S1
      </a>{' '}
      ·{' '}
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
        CC BY&nbsp;4.0
      </a>
    </>
  );
}
