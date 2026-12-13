import { noiseSource, random, sheet } from './sky.ts';
import { tau } from './navigation.ts';

type Brush = CanvasRenderingContext2D;
const { sin, cos } = Math;

// 让每道金属圈有自己的车纹、撞痕和积垢，边缘受磨最重。
export function burnish(c: Brush, radius: number, width: number, randomize: () => number) {
  c.save();
  for (let i = 0; i < radius * 3.4; i++) {
    const a = randomize() * tau;
    const offset = (randomize() - 0.5) * width;
    const r = radius + offset,
      edge = (Math.abs(offset) * 2) / width;
    const dark = randomize() > 0.46;
    c.beginPath();
    c.arc(0, 0, r, a, a + (1 + randomize() ** 3 * 36) / radius);
    c.strokeStyle = dark ? '#201608' : '#fae7b2';
    c.lineWidth = 0.07 + randomize() * 0.28;
    c.globalAlpha = 0.09 + edge * 0.27 + randomize() * 0.23;
    c.stroke();
    if (i % 4 === 0) {
      c.beginPath();
      c.moveTo(r * cos(a), r * sin(a));
      const b = a + ((randomize() - 0.54) * 7) / r,
        next = r + (randomize() - 0.5) * width;
      c.lineTo(next * cos(b), next * sin(b));
      c.stroke();
    }
  }
  c.restore();
}

// 刻线的起刀、走刀和收刀有细小差异。中心与读数仍然取准确的角度。
export function incise(
  c: Brush,
  rnd: () => number,
  x: number,
  y: number,
  u: number,
  v: number,
  color: string,
  w: number
) {
  const lean = (rnd() - 0.5) * 0.65;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo((x + u) / 2 + lean, (y + v) / 2 - lean, u, v);
  c.lineWidth = w * (0.65 + rnd() * 0.82);
  c.strokeStyle = color;
  c.globalAlpha = 0.56 + rnd() * 0.44;
  c.stroke();
  c.globalAlpha = 1;
}

// 预先按行取样。大面积氧化斑和细蚀点各用对应的采样密度。
const enamel = noiseSource(9107);
function field(width: number, seed: number, step: number) {
  const stride = Math.max(1, Math.floor(0.45 / step)),
    row = new Float32Array(width + stride);
  return (y: number) => {
    let start = enamel(seed, y * step);
    for (let x = 0; x < width; x += stride) {
      const end = enamel(seed + (x + stride) * step, y * step),
        delta = (end - start) / stride;
      for (let dx = 0; dx < stride; dx++) row[x + dx] = start + dx * delta;
      start = end;
    }
    return row;
  };
}

// 只在制版时计算位移和氧化。深色蓝漆露出划痕，暖色金属则生出铜绿。
export function etch(c: Brush, seed: number) {
  const { width: w, height: h } = c.canvas;
  const image = c.getImageData(0, 0, w, h),
    out = image.data;
  const src = out.slice(),
    rnd = random(seed + 1);
  const stain = field(w, seed, 0.011),
    grain = field(w, seed + 45, 0.073),
    fleck = field(w, seed + 133, 0.22);
  for (let y = 1; y < h - 1; y++) {
    const blotches = stain(y),
      grooves = grain(y),
      spots = fleck(y);
    for (let x = 1, i = (y * w + 1) * 4; x < w - 1; x++, i += 4) {
      if (src[i + 3] === 0) continue;
      const pigment = blotches[x],
        tooth = grooves[x],
        spot = spots[x],
        pore = rnd();
      const wear = 0.41 * pigment + 0.26 * tooth + 0.2 * spot + 0.13 * pore;
      const dx = (tooth - 0.5) * 1.6 + (pore - 0.5) * 0.36;
      const dy = (grooves[w - x] - 0.5) * 1.58 + (spot - 0.5) * 0.46;
      const j = dx > 0 ? i + 4 : i - 4,
        k = dy > 0 ? i + 4 * w : i - 4 * w;
      const fx = Math.abs(dx),
        fy = Math.abs(dy);
      const a = (1 - fx) * (1 - fy),
        b = fx * (1 - fy),
        d = (1 - fx) * fy,
        e = fx * fy;
      const metal = Math.max(0, Math.min(1, (src[i] - src[i + 2] + 8) / 35));
      const pit = Math.max(0, Math.min(1, (wear - 0.565) * 6)) * metal;
      const tint = (spot - 0.5) * 0.25 + (pore - 0.5) * 0.35 + (pigment - 0.5) * 0.32;
      const value = (1 + tint) * (1 - 0.71 * pit);
      const dust = (pore - 0.45) * 17 + (tooth - 0.5) * 9 + (wear - 0.47) * 18;
      for (let channel = 0; channel < 3; channel++) {
        const color =
          src[i + channel] * a + src[j + channel] * b + src[k + channel] * d + src[j + k - i + channel] * e;
        out[i + channel] = color * value + dust + pit * (channel === 0 ? 6 : channel === 1 ? 44 : 35);
      }
    }
  }
  c.putImageData(image, 0, 0);
  return image;
}

// 小件先单独着色、蚀刻，运动时只需重新定位。
export function impression(width: number, height: number, seed: number, draw: (c: Brush) => void) {
  const plate = sheet(width * 4, height * 4);
  plate.scale(4, 4);
  plate.translate(width / 2, height / 2);
  draw(plate);
  etch(plate, seed);
  return (c: Brush, angle = 0) => {
    c.save();
    c.rotate(angle);
    c.drawImage(plate.canvas, -width / 2, -height / 2, width, height);
    c.restore();
  };
}
