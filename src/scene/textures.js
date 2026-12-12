import * as THREE from 'three';

/** Procedural canvas textures. No image files, no third-party assets. */

function makeCanvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return { c, ctx: c.getContext('2d') };
}

function finish(c, repeatX, repeatY) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Irregular flagstone paving. */
export function flagstoneTexture(repeat = 8) {
  const { c, ctx } = makeCanvas(512);
  ctx.fillStyle = '#6a635a';
  ctx.fillRect(0, 0, 512, 512);
  const cols = 4, rows = 4, cw = 512 / cols, ch = 512 / rows;
  const shades = ['#8d8579', '#948b7e', '#867d72', '#9a9184', '#8a8175'];
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const ox = k * cw, oy = r * ch;
      const jx = (Math.random() - 0.5) * 8, jy = (Math.random() - 0.5) * 8;
      ctx.beginPath();
      const steps = 7;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const rx = (cw / 2 - 2) * (0.96 + Math.random() * 0.1);
        const ry = (ch / 2 - 2) * (0.96 + Math.random() * 0.1);
        const px = ox + cw / 2 + jx + Math.cos(a) * rx;
        const py = oy + ch / 2 + jy + Math.sin(a) * ry;
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = shades[Math.floor(Math.random() * shades.length)];
      ctx.fill();
    }
  }
  // speckle
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 1.5);
  }
  return finish(c, repeat, repeat);
}

/** Lime plaster: warm off-white with soft mottling. */
export function plasterTexture(repeatX = 4, repeatY = 2) {
  const { c, ctx } = makeCanvas(512);
  ctx.fillStyle = '#e3d9c9';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const r = 6 + Math.random() * 60;
    ctx.beginPath();
    ctx.arc(Math.random() * 512, Math.random() * 512, r, 0, Math.PI * 2);
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(190,175,152,0.10)' : 'rgba(255,252,244,0.10)';
    ctx.fill();
  }
  return finish(c, repeatX, repeatY);
}

/** Dark walnut grain. */
export function woodTexture(repeatX = 2, repeatY = 1) {
  const { c, ctx } = makeCanvas(512);
  ctx.fillStyle = '#4a2f22';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * 512;
    const w = 1 + Math.random() * 5;
    const dark = Math.random() > 0.45;
    ctx.fillStyle = dark ? 'rgba(28,16,10,0.55)' : 'rgba(126,86,58,0.35)';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let y = 0; y <= 512; y += 32) {
      ctx.lineTo(x + Math.sin((y / 512) * Math.PI * 2 + i) * 5, y);
    }
    ctx.lineTo(x + w, 512);
    for (let y = 512; y >= 0; y -= 32) {
      ctx.lineTo(x + w + Math.sin((y / 512) * Math.PI * 2 + i) * 5, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  return finish(c, repeatX, repeatY);
}

/** Pale marble for table tops. */
export function marbleTexture(repeat = 1) {
  const { c, ctx } = makeCanvas(512);
  ctx.fillStyle = '#efe9df';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26; i++) {
    ctx.beginPath();
    ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(120,116,110,0.35)' : 'rgba(180,170,155,0.45)';
    ctx.lineWidth = 0.6 + Math.random() * 2.2;
    let x = Math.random() * 512, y = Math.random() * 512;
    ctx.moveTo(x, y);
    for (let s = 0; s < 9; s++) {
      x += (Math.random() - 0.5) * 130;
      y += (Math.random() - 0.5) * 130;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return finish(c, repeat, repeat);
}

/** Sand for the beach strip. */
export function sandTexture(repeatX = 12, repeatY = 3) {
  const { c, ctx } = makeCanvas(256);
  ctx.fillStyle = '#d9c9a6';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 14000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(150,130,95,0.12)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.4, 1.4);
  }
  return finish(c, repeatX, repeatY);
}

/** Faint ripple normal-ish map for the sea (used as a bump map). */
export function rippleTexture(repeat = 40) {
  const { c, ctx } = makeCanvas(256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    const r = 4 + Math.random() * 18;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.5)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  return t;
}
