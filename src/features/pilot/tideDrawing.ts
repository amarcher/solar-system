import { tideSites } from './tideSites';
import { localTide } from './localTide';

// One cross-section for the browser and both headset eyes. Repaint only
// when the site has moved by a visible fraction of the diagram's radius.
export function tideDrawing(canvas: HTMLCanvasElement) {
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d')!;
  const tau = 2 * Math.PI;
  function circle(x: number, y: number, r: number) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
  }
  function arrow(x: number, y: number, site = false) {
    const a = localTide(x);
    const dx = a.dx * 62,
      dy = (y < 0 ? -1 : 1) * a.dy * 62;
    c.save();
    c.translate(216 + x * 127, 256 + y * 127);
    c.rotate(Math.atan2(dy, dx));
    c.lineWidth = site ? 8 : 5;
    c.strokeStyle = site ? '#fff' : '#ffbf64';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const length = Math.hypot(dx, dy);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(length, 0);
    c.moveTo(length - 12, -10);
    c.lineTo(length, 0);
    c.lineTo(length - 12, 10);
    c.stroke();
    c.restore();
  }
  let last = Infinity;
  return (cosine?: number) => {
    if (cosine === undefined) return false;
    const angle = Math.acos(Math.min(1, Math.max(-1, cosine)));
    if (Math.abs(angle - last) < 0.001) return false;
    last = angle;
    const site = localTide(cosine);
    c.clearRect(0, 0, 512, 512);
    c.save();
    circle(256, 256, 251);
    c.clip();
    const night = c.createRadialGradient(211, 214, 80, 246, 256, 268);
    night.addColorStop(0, '#122335fa');
    night.addColorStop(1, '#030816df');
    c.fillStyle = night;
    c.fillRect(0, 0, 512, 512);
    // Cropped limb indicates the direction to Jupiter, never its scale.
    c.save();
    circle(740, 256, 308);
    c.shadowBlur = 35;
    c.shadowColor = '#ff943e99';
    c.fillStyle = '#e3ab7a';
    c.fill();
    c.clip();
    c.shadowBlur = 0;
    for (let i = 0; i < 48; i++) {
      c.fillStyle = ['#f9dfbb', '#ce946a', '#f4cb9a', '#975337', '#fbdbb3'][i % 5];
      c.fillRect(414, 11 * i, 100, 8 + 4 * Math.sin(i * 4));
    }
    const rim = c.createLinearGradient(432, 0, 508, 0);
    rim.addColorStop(0, '#fff9de');
    rim.addColorStop(0.26, '#ffdda733');
    rim.addColorStop(1, '#33170988');
    c.fillStyle = rim;
    c.fillRect(420, 0, 100, 512);
    c.restore();
    circle(216, 256, 127);
    const globe = c.createRadialGradient(294, 204, 18, 254, 256, 166);
    globe.addColorStop(0, '#587c9b');
    globe.addColorStop(0.68, '#1a314b');
    globe.addColorStop(1, '#0a1120');
    c.fillStyle = globe;
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = '#9ed6fb';
    c.stroke();
    c.strokeStyle = '#bde2ff55';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(216, 256);
    c.lineTo(216 + 127 * site.x, 256 - 127 * site.y);
    c.stroke();
    c.setLineDash([7, 8]);
    c.beginPath();
    c.moveTo(0, 256);
    c.lineTo(430, 256);
    c.stroke();
    c.setLineDash([]);
    circle(216, 256, 5);
    c.fillStyle = '#ccdeee';
    c.fill();
    for (const { x, y } of tideSites) {
      circle(x, y, 27);
      c.fillStyle = '#04142588';
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = '#9aeaff';
      c.stroke();
      circle(x, y, 8);
      c.fillStyle = '#a6eeff';
      c.fill();
    }
    for (let i = 0; i < 12; i++) {
      const theta = (i * tau) / 12;
      // Fade neighboring arrows under the moving site instead of popping.
      c.globalAlpha = Math.min(1, Math.max(0, (0.98 - Math.cos(theta + angle)) / 0.06));
      if (c.globalAlpha) arrow(Math.cos(theta), Math.sin(theta));
    }
    c.globalAlpha = 1;
    c.shadowBlur = 14;
    c.shadowColor = '#020915';
    arrow(site.x, -site.y, true);
    circle(216 + site.x * 127, 256 - site.y * 127, 14);
    c.strokeStyle = '#08223c';
    c.lineWidth = 8;
    c.stroke();
    c.fillStyle = '#fff';
    c.fill();
    c.restore();
    circle(256, 256, 251);
    c.strokeStyle = '#aecbea66';
    c.lineWidth = 2;
    c.stroke();
    return true;
  };
}
