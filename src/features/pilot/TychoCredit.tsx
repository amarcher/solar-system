import { tychoRelief } from './lunarGuide';

export function TychoCredit({ photo }: { photo: boolean }) {
  return (
    <>
      {tychoRelief}{' '}
      {photo
        ? 'Peak photographs retain shadows from the original observations.'
        : 'The simulation relights the peak using texture detail from lunar photographs.'}{' '}
      <a href="https://pgda.gsfc.nasa.gov/products/54" target="_blank" rel="noreferrer">
        SLDEM2015 · NASA/GSFC and JAXA
      </a>{' · '}
      <a href="https://data.lroc.im-ldi.com/lroc/view_rdr/NAC_DTM_TYCHOPK" target="_blank" rel="noreferrer">
        LROC · NASA/GSFC/Arizona State University
      </a>
    </>
  );
}
