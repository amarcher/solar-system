/// <reference types="node" />
import { gunzipSync } from 'node:zlib';
import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { estimateTextureBytes, getBodyTexture, getBodyTextureAsset, selectTextureVariant, textureManifest } from './textureManifest';
import type { TextureAsset } from './textureManifest';
import { planets } from './planets';
import { moons } from './moons';

const publicRoot = fileURLToPath(new URL('../../public/', import.meta.url));
function images(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? images(path) : /\.(jpg|png|webp)$/.test(path) ? [`/${relative(publicRoot, path)}`] : [];
  });
}

describe('texture inventory', () => {
  it('lists only existing assets and covers the bundled texture inventory', () => {
    const paths = textureManifest.flatMap((asset) => asset.variants.map((variant) => variant.path));
    expect(new Set(paths).size).toBe(paths.length);
    expect(new Set(textureManifest.map((asset) => asset.id)).size).toBe(textureManifest.length);
    paths.forEach((path) => expect(existsSync(join(publicRoot, path))).toBe(true));
    expect([...paths].sort()).toEqual(images(join(publicRoot, 'textures')).sort());
  });

  it('never constructs paths for unsupported body IDs', () => {
    for (const id of ['', '  ', '../../etc/passwd', 'not-a-moon']) {
      expect(getBodyTexture(id)).toBeNull();
    }
    expect(getBodyTexture('earth')?.path).toBe('/textures/2k/earth_diffuse.jpg');
  });

  it('selects registered resolution variants deterministically and gates detail maps', () => {
    const sample: TextureAsset = {
      id: 'test', kind: 'diffuse', provenance: textureManifest[0].provenance,
      variants: [
        { path: '/8k', width: 8192, height: 4096, detailOnly: true },
        { path: '/1k', width: 1024, height: 512 },
        { path: '/2k', width: 2048, height: 1024 },
      ],
    };
    expect(selectTextureVariant(sample)?.path).toBe('/2k');
    expect(selectTextureVariant(sample, { maxWidth: 1024 })?.path).toBe('/1k');
    expect(selectTextureVariant(sample, { maxWidth: 512 })?.path).toBe('/1k');
    expect(selectTextureVariant(sample, { maxWidth: 8192 })?.path).toBe('/2k');
    expect(selectTextureVariant(sample, { detail: true, maxWidth: 8192 })?.path).toBe('/8k');
    expect(selectTextureVariant(sample, { detail: true, maxWidth: 2048 })?.path).toBe('/2k');
    expect(getBodyTexture('earth', { maxWidth: 1024 })?.width).toBe(2048);
  });

  it('makes legacy attribution uncertainty explicit', () => {
    for (const asset of textureManifest) {
      expect(asset.provenance.notes.length).toBeGreaterThan(20);
    }
    const diffuse = textureManifest.filter((asset) => asset.kind === 'diffuse');
    for (const asset of diffuse) {
      expect(asset.provenance.status).toBe('verified');
      expect(asset.provenance.credit).not.toMatch(/review/i);
    }
    expect(estimateTextureBytes(8192, 4096)).toBe(178956971);
  });

  it('keeps verified Earth and Moon files tied to their publisher byte matches', () => {
    const publisherHashes = {
      'earth-diffuse': '767ee1dc6eb3802699bfccf6f264880f8acd0b80de3191cd24984fe279b07b7c',
      'earth-clouds': 'fffd7f68d41b37274822150e54a6ef605af1d3ec35624d9f628c3b896bfa42ed',
      'moon-diffuse': 'f7130a1822681fa7512d7dcfd40db8c10b9ba4f06777910348698260ed7a2170',
    };
    for (const [id, sha256] of Object.entries(publisherHashes)) {
      const asset = textureManifest.find((entry) => entry.id === id)!;
      expect(asset.provenance.status).toBe('verified');
      expect(asset.provenance.credit).toContain(id==='moon-diffuse' ? 'NASA Scientific Visualization Studio' : 'Solar System Scope');
      expect(createHash('sha256').update(readFileSync(join(publicRoot, asset.variants[0].path))).digest('hex')).toBe(sha256);
    }
  });

  it('locks the south-first LRO slope field independently of compression',()=>{
    const slopes=gunzipSync(readFileSync(join(publicRoot,'data/lola-slopes-v1.bin')));
    expect(slopes.length).toBe(2048*1024*4);
    // Inner walls around Tycho (43.31° S, 11.36° W) face the crater floor.
    const at = (dx: number, dy: number) => 4 * ((265 + dy) * 2048 + 959 + dx);
    expect(slopes[at(-9, 0)]).toBeGreaterThan(135);
    expect(slopes[at(9, 0)]).toBeLessThan(120);
    expect(slopes[at(0, -6) + 1]).toBeGreaterThan(135);
    expect(slopes[at(0, 6) + 1]).toBeLessThan(120);
    expect(createHash('sha256').update(slopes).digest('hex')).toBe('a991fd886759014fec233f92ec509a49eb081036f2378f46392d6c93d81a5359');
  });

  it('upgrades only a selected Uranian moon within its graphics budget', () => {
    const moonIds = ['miranda', 'ariel', 'titania', 'oberon', 'umbriel'];
    for (const selectedId of moonIds) {
      const textures = moonIds.map((id) => getBodyTexture(id, { detail: id === selectedId, maxWidth: 2048 }));
      expect(textures.filter((variant) => variant?.width === 1440)).toHaveLength(1);
      expect(textures.filter((variant) => variant?.width === 1024)).toHaveLength(4);
      expect(getBodyTexture(selectedId, { detail: true, maxWidth: 1024 })?.width).toBe(1024);
      expect(getBodyTexture(selectedId, { maxWidth: 8192 })?.width).toBe(1024);
      const asset = getBodyTextureAsset(selectedId);
      expect(asset?.provenance.status).toBe('verified');
      expect(asset?.coverage).toContain('Plain gray');
    }
  });

  it('replaces non-commercial legacy maps with liberally licensed, hash-locked sources', () => {
    expect(getBodyTextureAsset('moon')?.provenance).toMatchObject({
      status: 'verified', sourceUrl: 'https://science.nasa.gov/svs/cgi-moon-kit/',
    });
    for (const asset of textureManifest) {
      expect(asset.provenance.notes).not.toMatch(/Albers/);
    }
    const manifest = JSON.parse(readFileSync(join(publicRoot, '../docs/assets/public-domain-maps.manifest.json'), 'utf8')) as {
      bodies: { id: string; outputs: { path: string; sha256: string }[] }[];
    };
    expect(manifest.bodies).toHaveLength(18);
    for (const body of manifest.bodies) {
      const asset = getBodyTextureAsset(body.id);
      expect(asset?.provenance.sourceUrl).toMatch(/^https:\/\//);
      expect(asset?.provenance.licenseUrl).toMatch(/^https:\/\//);
      expect(asset?.variants.map((variant) => `public${variant.path}`)).toEqual(body.outputs.map((output) => output.path));
      for (const output of body.outputs) {
        expect(createHash('sha256').update(readFileSync(join(publicRoot, '..', output.path))).digest('hex')).toBe(output.sha256);
      }
    }
  });

  it('labels invented surfaces', () => {
    for (const id of ['proteus', 'nereid', 'styx', 'kerberos', 'himalia', 'valetudo', 'carme', 'pasiphae']) {
      const asset = getBodyTextureAsset(id);
      expect(asset?.illustration).toBe(true);
      expect(asset?.coverage).toMatch(/^Artist's illustration\./);
      expect(getBodyTexture(id)?.width).toBe(1024);
      expect(getBodyTexture(id, { detail: true })?.width).toBe(2048);
    }
    expect(textureManifest.filter((asset) => asset.illustration)).toHaveLength(8);
  });

  it('gives every planet and moon a surface, observed or imagined', () => {
    for (const body of [...planets, ...moons]) expect(getBodyTexture(body.id), body.name).not.toBeNull();
  });

  it('credits and hash-locks the verified small-moon maps', () => {
    const manifest = JSON.parse(readFileSync(join(publicRoot, '../docs/assets/small-moons.manifest.json'), 'utf8')) as {
      bodies: { id: string; outputs: { path: string; width: number; sha256: string }[] }[];
    };
    for (const body of manifest.bodies) {
      const asset = getBodyTextureAsset(body.id);
      expect(asset?.provenance.status).toBe('verified');
      expect(asset?.coverage).toBeTruthy();
      expect(asset?.displayNote).toBeTruthy();
      expect(asset?.variants.map((variant) => `public${variant.path}`)).toEqual(body.outputs.map((output) => output.path));
      for (const output of body.outputs) {
        expect(createHash('sha256').update(readFileSync(join(publicRoot, '..', output.path))).digest('hex')).toBe(output.sha256);
      }
    }
    expect(getBodyTexture('amalthea')?.width).toBe(1024);
    expect(getBodyTexture('amalthea', { detail: true })?.width).toBe(2048);
    expect(getBodyTexture('hydra', { detail: true })?.width).toBe(1024);
  });
});

it('preserves the full Hubble OPAL source separately from the default Jupiter texture', () => {
  const opal = textureManifest.find(asset => asset.id === 'jupiter-opal')!;
  const [map] = opal.variants;
  expect(map).toMatchObject({ detailOnly: true, width: 3600, height: 1800 });
  expect(opal.provenance.credit).toContain('M.H. Wong');
  const png = readFileSync(join(publicRoot, map.path));
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([map.width,map.height]);
  expect(createHash('sha256').update(png).digest('hex')).toBe('e79f89b68b4f1c73387b9871e82a31fb4f53e3885fb2f53dd074d8ac78cb38e3');
  expect(getBodyTexture('jupiter')?.path).toBe('/textures/2k/jupiter_diffuse.jpg');
});

it('retains the original NASA 2016 night map separately from Earth’s daytime surface', () => {
  const night = textureManifest.find(entry => entry.id === 'earth-night')!;
  const [map] = night.variants;
  expect(map).toMatchObject({ detailOnly: true, width: 3600, height: 1800 });
  expect(getBodyTexture('earth', { detail: true })?.path).not.toBe(map.path);
  expect(createHash('sha256').update(readFileSync(join(publicRoot,map.path))).digest('hex'))
    .toBe('4d2158f59123dadf0696a1cf8909c45018a1de8d0daab40da04122a5aa7f27c6');
});
