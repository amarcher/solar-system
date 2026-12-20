import { arrivals, lightDuration } from './sunlight';

export const width = 1080,
  height = 216,
  start = 46,
  end = 1000,
  rail = 122;
export const front = (fraction: number) => start + (end - start) * fraction;

export const targets = arrivals.map((a) => ({ ...a, center: front(a.seconds / lightDuration) / width }));
export const targetWidth = 120 / width;

// Both renderers reveal the lit copy over the dim one. The headset
// uploads this atlas only once, even while the moving front is visible.
export function lightMap(scene: string) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = 2 * height;
  const ctx = canvas.getContext('2d')!;
  function disc(x: number, y: number, r: number, fill: string | CanvasGradient) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  for (const lit of [false, true]) {
    ctx.fillStyle = 'rgba(3,9,20,.93)';
    ctx.beginPath();
    ctx.roundRect(0, 0, width, height, 50);
    ctx.fill();
    ctx.fillStyle = lit ? '#ffbf62' : '#526880';
    ctx.fillRect(start, rail - 2, end - start, 4);
    ctx.shadowBlur = 32;
    ctx.shadowColor = '#ffac38';
    disc(start, rail, 19, '#ffe6a7');
    ctx.shadowBlur = 0;
    for (const [i, { id, seconds, label }] of arrivals.entries()) {
      const x = front(seconds / lightDuration),
        y = 60;
      const r = [18, 36, 30, 24, 23][i];
      const tint = ['#57a9fa', '#e39b62', '#f1cd90', '#67e0e4', '#406dff'][i];
      const selected = scene === 'home-' + id;
      ctx.strokeStyle = lit ? '#ffca77' : '#8194ad';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, rail);
      ctx.lineTo(x, y + r + 6);
      ctx.stroke();
      disc(x, rail, lit ? 8 : 6, lit ? '#fff3ce' : '#a1b4cf');
      ctx.textAlign = 'center';
      ctx.font = '500 36px system-ui';
      ctx.fillStyle = lit ? '#ffe0aa' : '#b4c0d0';
      ctx.fillText(label, x, 184);
      ctx.save();
      ctx.translate(x, y);
      if (selected) {
        ctx.strokeStyle = '#ffcf77';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r + 10, 0, Math.PI * 2);
        ctx.stroke();
      }
      const gradient = ctx.createRadialGradient(-r * 0.57, -r * 0.32, 0, -r * 0.57, -r * 0.32, r * 1.6);
      gradient.addColorStop(0, '#fffbf1');
      gradient.addColorStop(0.34, tint);
      gradient.addColorStop(1, '#071328');
      ctx.globalAlpha = lit ? 1 : 0.65;
      disc(0, 0, r, gradient);
      if (id === 'jupiter' || id === 'earth') {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = id === 'earth' ? '#88c49d' : '#98442288';
        if (id === 'earth') {
          disc(-8, 5, 9, '#84be8c');
          disc(7, -9, 7, '#9ad0ac');
        } else for (const h of [-17, -9, 7, 17]) ctx.fillRect(-r, h, 2 * r, h === 7 ? 7 : 4);
        ctx.restore();
      }
      if (id === 'saturn' || id === 'uranus') {
        ctx.rotate(id === 'saturn' ? -0.33 : 1.36);
        ctx.lineWidth = id === 'saturn' ? 9 : 2;
        ctx.strokeStyle = id === 'saturn' ? '#dbc393' : '#96e7f2';
        ctx.beginPath();
        ctx.ellipse(0, 0, 1.7 * r, r * 0.34, 0, -0.88, Math.PI + 0.88);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.translate(0, height);
  }
  return canvas;
}
