// Run with the unmodified ldem_16_uint.tif from NASA's CGI Moon Kit.
// https://science.nasa.gov/svs/cgi-moon-kit/ (Ernie Wright, NASA SVS)
// This reader is intentionally specific to the hash-locked uncompressed
// little-endian LOLA grid, one strip per row, 0.5 m per elevation count.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

const source=readFileSync(process.argv[2]);
assert.equal(createHash('sha256').update(source).digest('hex'),
  '45a2b32d56e81ed30db07fead8abc842b249b6511219d9ca2c53f81bc2dc5d62');
const tags=new Map();
const start=source.readUInt32LE(4);
for(let i=0;i<source.readUInt16LE(start);i++){
  const pos=start+2+12*i;
  tags.set(source.readUInt16LE(pos),source.readUInt32LE(pos+8));
}
const w=tags.get(256),h=tags.get(257);
assert.deepEqual([w,h,tags.get(258),tags.get(259),tags.get(278)],[5760,2880,16,1,1]);
const rows=Array.from({length:h},(_,i)=>source.readUInt32LE(tags.get(273)+4*i));
const W=2048,H=1024;
const elevations=new Float32Array(W*H);
const step=w/W;
const meters=1737400*Math.PI/H;
// Integrate the exact overlap of each output cell and the original grid.
for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  let sum=0;
  for(let j=Math.floor(y*step);j<(y+1)*step;j++){
    const dy=Math.min(j+1,(y+1)*step)-Math.max(j,y*step);
    for(let i=Math.floor(x*step);i<(x+1)*step;i++){
      const dx=Math.min(i+1,(x+1)*step)-Math.max(i,x*step);
      sum+=source.readUInt16LE(rows[j]+2*i)*.5*dx*dy;
    }
  }
  elevations[y*W+x]=sum/(step*step);
}
const bytes=Buffer.alloc(W*H*4);
for(let y=0;y<H;y++){
  // A longitude cell shrinks toward each pole. Sample over a comparable
  // physical baseline to avoid amplifying sub-pixel differences there.
  const latScale=Math.sin((y+.5)*Math.PI/H);
  const stride=Math.round(1/latScale);
  const north=Math.max(0,y-1),south=Math.min(H-1,y+1);
  for(let x=0;x<W;x++){
    const west=elevations[y*W+(x+W-stride)%W],east=elevations[y*W+(x+stride)%W];
    const nx=(west-east)/(2*stride*meters*latScale);
    const ny=(elevations[south*W+x]-elevations[north*W+x])/((south-north)*meters);
    const unit=127.5/Math.hypot(nx,ny,1);
    // Three's DataTexture starts at the south pole. U grows east, V north.
    const offset=4*((H-1-y)*W+x);
    bytes[offset]=Math.round(127.5+nx*unit);
    bytes[offset+1]=Math.round(127.5+ny*unit);
    bytes[offset+2]=Math.round(127.5+unit);
    bytes[offset+3]=255;
  }
}
console.log('Uncompressed normal field SHA256',createHash('sha256').update(bytes).digest('hex'));
writeFileSync('public/data/lola-slopes-v1.bin',gzipSync(bytes,{level:9}));
