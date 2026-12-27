// Nền ô nhạc: màu người dùng chọn, hơi trong suốt để vẫn thấy nền phía sau
export function musicBoxBg(hex, alpha = 0.82) {
  const clean = String(hex || '').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (full.length !== 6 || Number.isNaN(num)) return hex;
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

// Ô nhạc đồng bộ với thẻ Basic: cùng màu, cùng độ trong suốt, cùng độ mờ nền.
// `musicBoxColor` (nếu người dùng chọn) chỉ thay màu, vẫn theo độ trong suốt/blur của thẻ.
export function musicBoxSyncStyle({ cardColor, musicBoxColor, opacity, blur, gradient, gradientFrom, gradientTo }) {
  const o = Math.max(0, Math.min(100, Number(opacity) || 0)) / 100;
  const b = Math.round((Math.max(0, Number(blur) || 0) / 100) * 40);
  const base = musicBoxColor || cardColor || '#141417';
  let background;
  if (o <= 0.02) background = 'transparent';
  else if (gradient && !musicBoxColor) {
    background = `linear-gradient(145deg, ${musicBoxBg(gradientFrom || base, o)}, ${musicBoxBg(gradientTo || base, o * 0.65)})`;
  } else background = musicBoxBg(base, o);
  const filter = b > 0 ? `blur(${b}px)` : 'none';
  return {
    background,
    backdropFilter: filter,
    WebkitBackdropFilter: filter,
    border: 'none',
    boxShadow: o <= 0.05 ? 'none' : undefined
  };
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h / 6, s, l];
}

function hslToHex(h, s, l) {
  const hue2rgb = (p, q, t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  let r;
  let g;
  let b;
  if (s === 0) {
    r = l;
    g = l;
    b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  const toHex = (x) => Math.round(Math.max(0, Math.min(255, x * 255))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function sampleImageColor(url) {
  return new Promise((resolve) => {
    if (!url || typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      try {
        const size = 24;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        // Gom màu vào 12 nhóm sắc độ (hue) ưu tiên màu tươi, rõ nét trên nền tối
        const buckets = new Map();
        let fallbackR = 0;
        let fallbackG = 0;
        let fallbackB = 0;
        let fallbackCount = 0;

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 140) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const [h, s, l] = rgbToHsl(r, g, b);
          if (l < 0.12 || l > 0.94) continue;

          fallbackR += r;
          fallbackG += g;
          fallbackB += b;
          fallbackCount += 1;

          const bin = s < 0.12 ? -1 : Math.floor(h * 12) % 12;
          const weight = (s * 2.2 + 0.15) * (1 - Math.abs(l - 0.54));
          const cur = buckets.get(bin) || { w: 0, r: 0, g: 0, b: 0 };
          cur.w += weight;
          cur.r += r * weight;
          cur.g += g * weight;
          cur.b += b * weight;
          buckets.set(bin, cur);
        }

        let best = null;
        buckets.forEach((bkt, key) => {
          if (key === -1) return;
          if (!best || bkt.w > best.w) best = bkt;
        });

        let r;
        let g;
        let b;
        if (best && best.w > 0) {
          r = best.r / best.w;
          g = best.g / best.w;
          b = best.b / best.w;
        } else if (fallbackCount > 0) {
          r = fallbackR / fallbackCount;
          g = fallbackG / fallbackCount;
          b = fallbackB / fallbackCount;
        } else {
          return resolve(null);
        }

        // Nâng nhẹ độ sáng để icon luôn nổi bật, dễ nhìn trên nền kính tối
        const [h, s, l] = rgbToHsl(r, g, b);
        const tunedS = s < 0.1 ? s : Math.min(0.92, Math.max(0.45, s));
        const tunedL = Math.min(0.78, Math.max(0.6, l));
        resolve(hslToHex(h, tunedS, tunedL));
      } catch (_) {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// Trích xuất màu chủ đạo đồng bộ từ danh sách ảnh (ưu tiên avatar -> banner -> hình nền)
export async function extractAccentFromImages(urls = []) {
  for (const url of urls) {
    if (!url) continue;
    const color = await sampleImageColor(url);
    if (color) return color;
  }
  return null;
}
