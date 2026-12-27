import { icons } from '../features/pilot/icons';
import { controlContext, finish } from './textSprite';

const paths = {
  ...icons,
  journal: 'M19 3H7Q4 3 4 6V19Q4 16 7 16H19V3ZM4 19Q4 21 7 21H19V16M10 3V11L13 9L16 11V3',
  bookmark: 'M6 4Q6 3 7 3H17Q18 3 18 4V21L12 17L6 21ZM9 10L11 12L15 8',
  trash: 'M3 6H21M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17',
  expandPair:'M2 12h7M6 8l-4 4 4 4M22 12h-7M18 8l4 4-4 4',
  contractPair:'M2 12h8M6 8l4 4-4 4M22 12h-8M18 8l-4 4 4 4',
  window:'M12 2a10 10 0 1 0 .01 0M3 14q2-3 5 0t5 0t5 0t3 0M6 10h12M9 10a3 3 0 0 1 6 0',
  journey:'M5 14a3 3 0 1 0 .01 0M19 3a3 3 0 1 0 .01 0M8 17h8a3 3 0 0 0 0-6H8a2.5 2.5 0 0 1 0-5h8',
  narrate:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  orbit: 'M10 3a5 5 0 1 0 .01 0M2 14Q13 23 22 10M16 10h6v6',
  passages: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17',
  core: 'M12 2a10 10 0 1 0 .01 0M12 8a4 4 0 1 0 .01 0M12 11v2',
  mantle: 'M2 12a10 10 0 0 1 20 0M5 12a7 7 0 0 1 14 0M2 12h3m14 0h3M2 16l10 5 10-5',
  surface: 'M2 17l6-9 4 6 3-4 7 9H2zM17 4a2 2 0 1 0 .01 0',
  pinpoint: 'M12 4a8 8 0 1 0 .01 0M12 1v6m0 10v6M1 12h6m10 0h6',

  radio:'M3 8a11 11 0 0 0 13 13L3 8ZM10 15l5-5M13 4a7 7 0 0 1 7 7M13 8a3 3 0 0 1 3 3M6 19l-2 3h9',
  transit: 'M12 2a10 10 0 1 0 .01 0M3 9h18M3 15h9m6 0h3M18 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  room: 'M3 6l9-4 9 4v12l-9 4-9-4zM3 6l9 4 9-4M12 10v12',
  stop: 'M6 6h12v12H6Z',
  muted: 'M2 2l20 20M9 5a3 3 0 0 1 6 1v5M5 11a7 7 0 0 0 12 5M12 18v4',
};
export type ControlIcon = keyof typeof paths;

export function controlIcon(icon: ControlIcon, label: string, selected: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 160;
  const ctx = controlContext(canvas);
  const ink = '#0b1323',
    gold = '#ffcb7e';
  const active = icon === 'stop' ? '#ff897d' : gold;
  ctx.fillStyle = selected ? active : 'rgba(9,17,32,.91)';
  ctx.strokeStyle = selected ? active : 'rgba(190,215,247,.65)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(80, 80, 74, 0, 2 * Math.PI);
  ctx.fill();
  ctx.stroke();
  ctx.translate(32, 32);
  ctx.scale(4, 4);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = ctx.fillStyle = selected ? ink : icon === 'voice' ? gold : '#f4f8ff';
  ctx.lineWidth = icon === 'pause' ? 3.5 : 2;
  const path = new Path2D(paths[icon]);
  ctx.stroke(path);
  if (icon === 'play' || icon === 'stop') ctx.fill(path);
  const map = finish(canvas);
  map.name = label;
  return map;
}

// Use the same small stills as the screen picker. Draw onto a panel-owned
// canvas so disposal never invalidates an image in the shared texture cache.
export function passagePoster(image: CanvasImageSource, label: string, stops?:number) {
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 150;
  paintPoster(canvas, image, !!stops);
  if(stops){
    const ctx=canvas.getContext('2d')!;
    ctx.fillStyle='rgba(4,9,21,.82)';
    ctx.beginPath();
    ctx.roundRect(120-stops*6-6,117,stops*12+12,21,10);
    ctx.fill();
    ctx.fillStyle='#ffda94';
    for(let i=0;i<stops;i++){
      ctx.beginPath();
      ctx.arc(120+(i-(stops-1)/2)*12,127,3.5,0,Math.PI*2);
      ctx.fill();
    }
  }
  const texture = finish(canvas);
  texture.name = label;
  return texture;
}

export function paintPoster(canvas: HTMLCanvasElement, image: CanvasImageSource, cover=false) {
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(3, 3, 234, 144, 20);
  ctx.clip();
  if(cover && image instanceof HTMLImageElement){
    const w=image.naturalWidth,h=image.naturalHeight;
    const scale=Math.max(canvas.width/w,canvas.height/h);
    ctx.drawImage(image,(canvas.width-w*scale)/2,(canvas.height-h*scale)/2,w*scale,h*scale);
  }else ctx.drawImage(image, 0, 0, 240, 150);
  ctx.strokeStyle = '#ffdb9f';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.restore();
}


// Keep the aim target fixed while an image arrives. The number remains
// available when the chapter is opened without a network connection.
export function chapterPoster(image: CanvasImageSource | undefined, label: string, number: number, selected: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 160;
  const ctx = controlContext(canvas);
  ctx.beginPath();
  ctx.arc(80,80,73,0,2*Math.PI);
  ctx.fillStyle = '#071121';
  ctx.fill();
  ctx.strokeStyle = selected ? '#ffcb7e' : '#a7bad2';
  ctx.lineWidth = selected ? 9 : 3;
  ctx.stroke();
  if (image) {
    ctx.beginPath();
    ctx.arc(80,80,66,0,2*Math.PI);
    ctx.clip();
    ctx.drawImage(image,14,14,132,132);
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = '600 64px sans-serif';
    ctx.fillText(String(number),80,103);
  }
  const texture = finish(canvas);
  texture.name = label;
  return texture;
}
