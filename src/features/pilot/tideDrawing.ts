import { section, tideSites } from './tideSites';
import { localTide } from './localTide';

// One cross-section for the browser and both headset eyes. Repaint only
// when the site has moved by a visible fraction of the diagram's radius.
export function tideDrawing(canvas: HTMLCanvasElement) {
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d')!;
  const tau = 2 * Math.PI;
  // Reuse the app's Jupiter map. Cache just the cropped limb, so moving
  // the pointer or flying never reprojects the texture frame by frame.
  const limb = document.createElement('canvas');
  limb.width = 80;
  limb.height = 512;
  const image = new Image();
  let textured = false;
  image.onload = () => {
    const g = limb.getContext('2d')!;
    for (let y = 0; y < 512; y++) {
      const lat = Math.asin((256 - y) / 308);
      const width = 308 * Math.cos(lat);
      const left = 308 - width;
      if (left >= 80) continue;
      const row = (0.5 - lat / Math.PI) * image.height;
      g.drawImage(image, image.width * 0.32, row, image.width * 0.22, 2, left, y, width, 1);
    }
    textured = true;
    last = Infinity;
  };
  image.src = '/textures/2k/jupiter_diffuse.jpg';
  function circle(x: number, y: number, r: number) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
  }
  function arrow(x: number, y: number, site = false, preview = false) {
    const a = localTide(x);
    const dx = a.dx * 62,
      dy = (y < 0 ? -1 : 1) * a.dy * 62;
    c.save();
    c.translate(216 + x * 127, 256 + y * 127);
    c.rotate(Math.atan2(dy, dx));
    c.lineWidth = site ? 8 : 5;
    c.strokeStyle = preview ? '#7affdb' : site ? '#fff' : '#ffbf64';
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
  let priorPreview: number | undefined;
  return (cosine?: number, preview?: number) => {
    if (cosine === undefined) return false;
    const angle = Math.acos(Math.min(1, Math.max(-1, cosine)));
    if (Math.abs(angle - last) < 0.001 && priorPreview === preview) return false;
    last = angle;
    priorPreview = preview;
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
    if (textured) c.drawImage(limb, 432, 0);
    const rim = c.createLinearGradient(432, 0, 508, 0);
    rim.addColorStop(0, '#fff9de');
    rim.addColorStop(0.14, '#ffdda730');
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
    // Trace the selectable half. The diamonds sit where a local tangent
    // is parallel to the differential pull.
    c.lineWidth = 5;
    c.strokeStyle = '#8ae7ff';
    c.beginPath();
    c.arc(section.x, section.y, section.r, Math.PI, tau);
    c.stroke();
    for (const { x, y, id } of tideSites) {
      if (id.endsWith('crossing')) {
        c.save();
        c.translate(x, y);
        c.rotate(Math.PI / 4);
        c.fillStyle = '#72ffcf';
        c.shadowColor = '#43edc7';
        c.shadowBlur = 15;
        c.fillRect(-13, -13, 26, 26);
        c.restore();
        continue;
      }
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
      // Leave both diagonals on the active arc clear for the selected
      // site and its tangent. Keep the full reference field below.
      if (i > 6 && i !== 9) continue;
      const theta = (i * tau) / 12;
      // Fade neighboring arrows under the moving site instead of popping.
      c.globalAlpha = Math.min(1, Math.max(0, (0.98 - Math.cos(theta + angle)) / 0.06));
      if (preview !== undefined)
        c.globalAlpha *= Math.min(1, Math.max(0, (0.98 - Math.cos(theta + Math.acos(preview))) / 0.06));
      if (c.globalAlpha) arrow(Math.cos(theta), Math.sin(theta));
    }
    c.globalAlpha = 1;
    const focus = preview === undefined ? site : localTide(preview);
    if (preview !== undefined || Math.abs(focus.radial) < 0.02) {
      c.save();
      c.translate(216 + focus.x * 127, 256 - focus.y * 127);
      c.rotate(Math.atan2(focus.x, focus.y));
      c.strokeStyle = '#76ffda';
      c.lineWidth = 4;
      c.setLineDash([8, 6]);
      c.beginPath();
      c.moveTo(-68, 0);
      c.lineTo(68, 0);
      c.stroke();
      c.restore();
    }
    c.shadowBlur = 14;
    c.shadowColor = '#020915';
    arrow(site.x, -site.y, true);
    circle(216 + site.x * 127, 256 - site.y * 127, 14);
    c.strokeStyle = '#08223c';
    c.lineWidth = 8;
    c.stroke();
    c.fillStyle = '#fff';
    c.fill();
    if (preview !== undefined) {
      c.strokeStyle = '#72ffd1';
      c.lineWidth = 5;
      c.beginPath();
      c.arc(216, 256, 127, -angle, -Math.acos(preview), preview < cosine);
      c.stroke();
      arrow(focus.x, -focus.y, true, true);
      circle(216 + focus.x * 127, 256 - focus.y * 127, 14);
      c.fillStyle = '#72ffd1';
      c.fill();
    }
    c.restore();
    circle(256, 256, 251);
    c.strokeStyle = '#aecbea66';
    c.lineWidth = 2;
    c.stroke();
    return true;
  };
}
