/**
 * The brands' own logo files, bundled in public/logos and used wherever a brand
 * mark belongs: the street fascia, the kiosk stand, the menu board header and
 * the kiosk screen header. Trademarks of their owners, used for a non-commercial
 * demo.
 */
const FILES = {
  mcdonalds: 'mcdonalds.png',
  burgerking: 'burgerking.png',
  dominos: 'dominos.png',
};

const cache = new Map();

export function brandLogoUrl(id) {
  const file = FILES[id];
  if (!file) return null;
  return `${import.meta.env.BASE_URL}logos/${file}`;
}

/** Load a brand logo once; calls back immediately when it is already decoded. */
export function loadBrandLogo(id, onLoad) {
  const url = brandLogoUrl(id);
  if (!url) return null;
  const hit = cache.get(id);
  if (hit) {
    if (hit.complete && hit.naturalWidth) onLoad && onLoad(hit);
    else hit.addEventListener('load', () => onLoad && onLoad(hit), { once: true });
    return hit;
  }
  const img = new Image();
  img.onload = () => onLoad && onLoad(img);
  img.src = url;
  cache.set(id, img);
  return img;
}

/** Draw a logo centred inside a box, scaled to fit without cropping. */
export function drawLogoContained(ctx, img, x, y, w, h) {
  if (!img || !img.width) return;
  const s = Math.min(w / img.width, h / img.height);
  const dw = img.width * s;
  const dh = img.height * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}
