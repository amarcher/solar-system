import { CanvasTexture, LinearFilter, SRGBColorSpace } from 'three';

/**
 * Text drawn to canvas textures. HTML labels are not shown inside an immersive
 * session, so everything readable in the room has to be part of the 3D scene.
 */

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export function finish(canvas: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

// Quest can stall for hundreds of ms when swapping GPU-backed icon
// and hint canvases together. Request a CPU-friendly backing for both
// small, draw-once uploads. Leave animated preview canvases alone.
export function controlContext(canvas: HTMLCanvasElement) {
  return canvas.getContext('2d', { willReadFrequently: true })!;
}

export const LABEL_ASPECT = 4;

/**
 * A short line of text: a name tag, or with `button` a pill the viewer can tap.
 * Long text shrinks to fit.
 */
export function createLabelTexture(text: string, { button = false, wide = false } = {}): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = wide ? 768 : 512;
  canvas.height = 128;
  const ctx = wide ? controlContext(canvas) : canvas.getContext('2d')!;
  const room = canvas.width - (button ? 72 : 24);
  let size = 64;
  do ctx.font = `600 ${size}px ${FONT}`;
  while (ctx.measureText(text).width > room && (size -= 2) > 20);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (button) {
    ctx.fillStyle = 'rgba(12, 18, 44, 0.88)';
    ctx.strokeStyle = 'rgba(255, 190, 90, 0.95)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(6, 6, canvas.width - 12, canvas.height - 12, (canvas.height - 12) / 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // A dark outline keeps white text readable over a bright room.
    ctx.lineJoin = 'round';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(5, 8, 20, 0.85)';
    ctx.strokeText(text, canvas.width / 2, canvas.height / 2);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
  return finish(canvas);
}

// A single texture keeps the credit attached to the flight hint as it
// faces the viewer. Both fade with the same controller or hand gesture.
export function createFlightHint(action: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 192;
  const ctx = controlContext(canvas);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(5, 8, 20, .9)';
  ctx.lineWidth = 12;
  function line(text: string, y: number, size: number, color: string) {
    ctx.font = `600 ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.strokeText(text, 384, y, 740);
    ctx.fillText(text, 384, y, 740);
  }
  line(action, 56, 62, '#fff');
  line('Artist’s impression', 134, 52, '#ffda97');
  return finish(canvas);
}

/** Soft radial glow standing in for the bloom pass, which cannot run in a headset. */
export function createGlowTexture(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(255, 214, 140, 0.9)');
  gradient.addColorStop(0.35, 'rgba(255, 170, 70, 0.35)');
  gradient.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  return finish(canvas);
}

/** Authored observation, opened only on request from the journey dock. */
export function journeyCard(title:string, line:string, index=-1, count=0) {
  const canvas=document.createElement('canvas');
  canvas.width=1152;
  canvas.height=384;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='rgba(7,17,33,.94)';
  ctx.beginPath();
  ctx.roundRect(0,0,canvas.width,canvas.height,44);
  ctx.fill();
  ctx.fillStyle='#ffcb7e';
  ctx.font='600 42px '+FONT;
  const first = canvas.width - 60 - (count - 1)*32;
  ctx.fillText(title,48,64,count ? first-85 : canvas.width-96);
  for (let i=0; i<count; i++){
    ctx.fillStyle = i===index ? '#ffcb7e' : i<index ? '#d9e7ff' : '#677795';
    ctx.beginPath();
    ctx.arc(first+32*i,49,i===index ? 10 : 6,0,2*Math.PI);
    ctx.fill();
  }
  ctx.font='400 38px '+FONT;
  ctx.fillStyle='white';
  let row='',y=126;
  for(const word of line.split(' ')){
    if(ctx.measureText(row+word).width>1056){
      ctx.fillText(row,48,y);
      row='';
      y+=47;
    }
    row+=word+' ';
  }
  ctx.fillText(row,48,y);
  return finish(canvas);
}

export function probeStrip(reading:string) {
  const canvas=document.createElement('canvas');
  canvas.width=840;
  canvas.height=120;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='rgba(27,14,7,.86)';
  ctx.beginPath();
  ctx.roundRect(0,0,840,120,60);
  ctx.fill();
  ctx.fillStyle='#ffedcf';
  ctx.font='500 48px '+FONT;
  ctx.textAlign='center';
  ctx.fillText(reading,420,77,784);
  return finish(canvas);
}
