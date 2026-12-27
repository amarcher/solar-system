// Solar System Scope, CC BY 4.0. See scripts/assets/planet-previews.sh.
// Inline the compressed bytes so a stalled network cannot block the preview.
// useTexturePath still skips decoding and uploading covered planets.
const previews = import.meta.glob<string>('./planetPreviews/*.webp', {
  query: '?inline', import: 'default', eager: true,
});

export function planetPreview(id: string) {
  return previews[`./planetPreviews/${id}.webp`] ?? '';
}
