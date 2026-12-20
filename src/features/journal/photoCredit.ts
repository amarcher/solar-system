export function credit(path: string) {
  const url = new URL(path, 'https://spaceexplorer.tech');
  const scene = url.searchParams.get('scene');
  const jpl = 'JPL satellite elements https://ssd.jpl.nasa.gov/sats/elem/';
  const source =
    scene === 'kraken'
      ? 'Cassini VIMS, NASA PIA18432. Local coastline and waves imagined.'
      : scene === 'titan'
        ? 'NASA Dragonfly https://science.nasa.gov/mission/dragonfly/ · Illustrated terrain and mission.'
        : scene === 'eclipse'
          ? 'NASA/GSFC and JAXA SLDEM2015 https://pgda.gsfc.nasa.gov/products/54 · LROC NASA/GSFC/Arizona State University https://data.lroc.im-ldi.com/lroc/view_rdr/NAC_DTM_TYCHOPK'
          : scene === 'io-heat' || scene === 'io-flex'
            ? jpl +
              ' · Heat markers where shown adapted from Davies et al., Table S1 https://doi.org/10.1038/s41550-023-02123-5 (enhanced size and color, https://creativecommons.org/licenses/by/4.0/).'
            : jpl;
  const plume = scene === 'io-plains' || (scene === 'orbit' && url.pathname.endsWith('/moons/io'))
    ? ' · Imagined Io plume where shown, 60× speed. Height inspired by Galileo https://science.nasa.gov/image-article/apod-2002-june-22-io-the-prometheus-plume/'
    : '';
  return 'Space Explorer · Artist’s representation. Scale and lighting may be enhanced. ' + source + plume;
}

// Uncompressed PNG iTXt. The CRC covers the chunk type and payload only.
function chunk(keyword: string, text: string) {
  const bytes = new TextEncoder().encode('iTXt' + keyword + '\0\0\0\0\0' + text);
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  const result = new Uint8Array(bytes.length + 8);
  const view = new DataView(result.buffer);
  view.setUint32(0, bytes.length - 4);
  result.set(bytes, 4);
  view.setUint32(bytes.length + 4, ~crc);
  return result;
}

export function creditedPNG(png: Blob, title: string, path: string) {
  // Browser-encoded PNG ends with the 12-byte IEND chunk.
  return new Blob(
    [
      png.slice(0, -12),
      chunk('Title', title),
      chunk('Description', credit(path)),
      chunk('Source', location.origin + path),
      png.slice(-12),
    ],
    { type: 'image/png' },
  );
}
