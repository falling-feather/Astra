import { $ } from './common.ts';
import { tau } from './navigation.ts';
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function noiseSource(seed: number) {
  const rnd = random(seed);
  const data = Float32Array.from({ length: 65536 }, () => rnd());
  return (x: number, y: number) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      v = y - j;
    const a = u * u * (3 - 2 * u),
      b = v * v * (3 - 2 * v);
    const k = (j & 255) << 8,
      l = ((j + 1) & 255) << 8,
      r = i & 255,
      s = (i + 1) & 255;
    return (
      (data[k + r] * (1 - a) + data[k + s] * a) * (1 - b) + (data[l + r] * (1 - a) + data[l + s] * a) * b
    );
  };
}
export function sheet(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w);
  canvas.height = Math.ceil(h);
  return canvas.getContext('2d')!;
}
function galacticDust() {
  const w = 1260,
    h = 780,
    g = sheet(w, h),
    img = g.createImageData(w, h),
    pix = img.data,
    noise = noiseSource(13),
    rnd = random(771);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const u = x / w,
        v = y / h;
      let a = u * 4 + 2,
        b = v * 2.9 + 0.3;
      const fold = (noise(a * 1.3, b * 1.3) - 0.5) * 0.17;
      const distance = v + u * 1.05 - 1.17 + fold;
      let layers = 0,
        amp = 0.53;
      for (let j = 0; j < 8; j++) {
        const n = noise(a, b);
        layers += n * amp;
        const next = a * 1.94 - b * 0.68 + 7.1;
        b = b * 1.94 + a * 0.68 + 12.2;
        a = next;
        amp *= 0.56;
      }
      const fleck = rnd(),
        shimmer = rnd();
      const band = Math.exp(-distance * distance * 15);
      const rift = 1 - 0.65 * Math.exp(-Math.pow((distance + fold * 0.6) * 20, 2));
      const lum = Math.pow(layers, 3.25) * band * rift * (0.7 + u) * (0.72 + fleck * 0.55);
      const base = Math.pow(layers, 2.5) * (0.22 + band);
      const horizon = Math.exp(-((v - 0.86) ** 2) * 50) * (0.8 - Math.abs(u - 0.56));
      const violet = Math.max(0, 0.53 - u) * band;
      const grit = (shimmer - 0.5) * 4;
      pix[i] = 4 + lum * 158 + base * 14 + horizon * 100 + violet * 36 + grit;
      pix[i + 1] = 12 + lum * 222 + base * 39 + horizon * 93 + grit;
      pix[i + 2] = 28 + lum * 274 + base * 87 + horizon * 104 + violet * 60 + grit;
      pix[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 50000; i++) {
    const x = rnd() * w,
      y = (1.17 - (x / w) * 1.05 + (rnd() + rnd() + rnd() - 1.5) * 0.26) * h;
    g.fillStyle = `rgba(212,232,255,${0.035 + rnd() ** 3 * 0.48})`;
    g.fillRect(x, y, 0.42 + rnd() * 0.6, 0.4 + rnd() * 0.58);
  }
  return g.canvas;
}
export function glint(c: CanvasRenderingContext2D, x: number, y: number, r: number, warm: boolean) {
  const tint = warm ? '255,213,148' : '185,224,255';
  const light = c.createRadialGradient(x, y, 0, x, y, 9 * r);
  light.addColorStop(0, `rgba(${tint},1)`);
  light.addColorStop(0.11, `rgba(${tint},.7)`);
  light.addColorStop(0.25, `rgba(${tint},.22)`);
  light.addColorStop(1, `rgba(${tint},0)`);
  c.fillStyle = light;
  c.fillRect(x - 9 * r, y - 9 * r, 18 * r, 18 * r);
  c.fillStyle = '#fff9dc';
  c.beginPath();
  c.arc(x, y, r * 0.74, 0, tau);
  c.fill();
  if (r > 1.45) {
    c.beginPath();
    c.moveTo(x - r * 4, y);
    c.lineTo(x - r * 0.33, y - r * 0.32);
    c.lineTo(x, y - r * 6);
    c.lineTo(x + r * 0.33, y - r * 0.32);
    c.lineTo(x + 4 * r, y);
    c.lineTo(x + r * 0.33, y + r * 0.3);
    c.lineTo(x, y + 6 * r);
    c.lineTo(x - r * 0.33, y + r * 0.3);
    c.closePath();
    c.fill();
  }
}
export function makeSky() {
  const root = $('#sky');
  const canvas = document.createElement('canvas');
  root.append(canvas);
  const ctx = canvas.getContext('2d', { alpha: false })!,
    dust = galacticDust();
  let p = 1,
    w = 0,
    h = 0,
    phase = 0,
    home = false,
    start = 0;
  const rnd = random(1964),
    stars = Array.from({ length: 1350 }, () => ({
      x: rnd(),
      y: rnd(),
      r: Math.pow(rnd(), 6) * 1.04 + 0.19,
      shift: rnd() * 6.28,
    }));
  const trails = Array.from({ length: 380 }, () => ({
    a: rnd() * tau,
    r: 0.35 + Math.pow(rnd(), 0.76) * 1.75,
    length: rnd() ** 2 * 0.61 + 0.014,
    gold: rnd() > 0.78,
    alpha: 0.05 + rnd() ** 4 * 0.5,
  }));
  let field = sheet(1, 1),
    cx = 0,
    cy = 0,
    R = 0;
  function size() {
    w = innerWidth;
    h = innerHeight;
    p = Math.min(devicePixelRatio, 1.6);
    canvas.width = w * p;
    canvas.height = h * p;
    field = sheet(w * p, h * p);
    field.scale(p, p);
    field.drawImage(dust, 0, 0, w, h);
    if (home) {
      // 在固定星野上印一次淡墨颗粒，避免与闪烁的星点一起跳动。
      const rnd = random(1831),
        tile = sheet(236, 201);
      const paper = tile.createImageData(tile.canvas.width, tile.canvas.height);
      for (let i = 0; i < paper.data.length; i += 4) {
        const ink = rnd();
        paper.data[i] = ink > 0.53 ? 136 : 3;
        paper.data[i + 1] = ink > 0.53 ? 128 : 11;
        paper.data[i + 2] = ink > 0.53 ? 104 : 14;
        paper.data[i + 3] = 14 + Math.abs(ink - 0.53) * 26;
      }
      tile.putImageData(paper, 0, 0);
      field.fillStyle = field.createPattern(tile.canvas, 'repeat')!;
      field.fillRect(0, 0, w, h);
      field.fillStyle = '#19312c2b';
      field.fillRect(0, 0, w, h);
    }
    const shade = field.createLinearGradient(0, 0, w, 0);
    shade.addColorStop(0, '#02081699');
    shade.addColorStop(0.32, '#020b1d75');
    shade.addColorStop(0.61, '#05163600');
    shade.addColorStop(1, '#030c1e33');
    field.fillStyle = shade;
    field.fillRect(0, 0, w, h);
    for (const s of stars) {
      field.fillStyle = `rgba(218,231,255,${0.25 + s.shift * 0.09})`;
      field.beginPath();
      field.arc(s.x * w, s.y * h, s.r, 0, tau);
      field.fill();
    }
    paint();
  }
  function paint() {
    ctx.setTransform(p, 0, 0, p, 0, 0);
    ctx.drawImage(field.canvas, 0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 84; i++) {
      const s = stars[i];
      ctx.globalAlpha = 0.57 + 0.36 * Math.sin(s.shift + phase * 1.6);
      glint(ctx, s.x * w, s.y * h, home ? s.r * 1.15 + 0.42 : s.r * 1.8 + 0.5, i % 5 === 0);
    }
    if (home) {
      for (const t of trails) {
        const a = t.a + phase * 0.011 + start;
        ctx.globalAlpha = t.alpha * (t.r < 0.89 ? 0.42 : 1);
        ctx.lineWidth = 0.38 + t.alpha * 0.84;
        ctx.strokeStyle = t.gold ? '#dec596' : '#85adb9';
        ctx.beginPath();
        ctx.arc(cx, cy, t.r * R, a - t.length, a);
        ctx.stroke();
        if (t.alpha > 0.33) {
          ctx.globalAlpha = t.alpha + 0.22;
          glint(ctx, cx + t.r * R * Math.cos(a), cy + t.r * R * Math.sin(a), t.length * 1.25 + 0.45, t.gold);
        }
      }
      for (let i = 0; i < 3; i++) {
        const u = (((phase + i * 4.45) % 13) + 13) % 13;
        if (u > 1.7) continue;
        const x = w * (0.59 + i * 0.18) - u * 180,
          y = h * (0.01 + i * 0.16) + u * 110;
        ctx.globalAlpha = Math.sin((u / 1.7) * Math.PI) * 0.8;
        const grad = ctx.createLinearGradient(x, y, x + 119, y - 73);
        grad.addColorStop(0, '#ffedcf');
        grad.addColorStop(1, '#b6eaff00');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 119, y - 73);
        ctx.stroke();
        glint(ctx, x, y, 1.9, true);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  addEventListener('resize', size);
  return {
    axis(x: number, y: number, radius: number) {
      cx = x;
      cy = y;
      R = radius;
    },
    mode(isHome: boolean) {
      home = isHome;
      phase = 0;
      start = 0;
      size();
    },
    tick(dt: number, offset: number) {
      phase += dt;
      start = offset;
      paint();
    },
  };
}
export type Sky = ReturnType<typeof makeSky>;

// Directional light on a noise-height sphere. The terminator stays fixed as the moon orbits.
export function moon(canvas: HTMLCanvasElement) {
  const N = 220,
    r = 100,
    c = canvas.getContext('2d')!;
  canvas.width = canvas.height = N;
  const img = c.createImageData(N, N),
    grid = noiseSource(749),
    rnd = random(685);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const a = (x - N / 2) / r,
        b = (y - N / 2) / r,
        s = 1 - a * a - b * b;
      if (s < 0) continue;
      const z = Math.sqrt(s),
        u = a * 2.2 + z * 0.7 + 10,
        v = b * 2.2 + z * 0.55 + 10;
      const n = grid(u, v) * 0.44 + grid(u * 3, v * 3) * 0.31 + grid(u * 8, v * 8) * 0.18 + rnd() * 0.19;
      const shade = Math.max(0, -a * 0.74 - b * 0.51 - z * 0.16 + n * 0.07);
      const i = (y * N + x) * 4,
        bright = Math.min(1.2, Math.pow(shade, 0.56) * (0.44 + 1.2 * n));
      img.data[i] = 18 + n * 12 + bright * 260;
      img.data[i + 1] = 33 + n * 15 + bright * 196;
      img.data[i + 2] = 58 + n * 21 + bright * 118;
      img.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  c.strokeStyle = '#f4d99991';
  c.lineWidth = 1.8;
  c.beginPath();
  c.arc(N / 2, N / 2, r, 0, tau);
  c.stroke();
}
