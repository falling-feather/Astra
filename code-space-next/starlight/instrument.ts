import { annulus, levels, opening, paintCase, rings, wall } from './case.ts';
import { burnish, etch, impression, incise } from './engraving.ts';
import { glint, moon, noiseSource, random, sheet } from './sky.ts';
import { globeRadius, rimRadius as radius, tau, type DialLayout, type Projection } from './navigation.ts';

type Brush = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const { sin, cos, PI } = Math;
const brass = [
  '#88653e',
  '#c8a77a',
  '#ecd198',
  '#a87d49',
  '#56402b',
  '#957443',
  '#ceab72',
  '#dab880',
  '#97683e',
  '#513224',
  '#a48b62',
  '#d3b181',
  '#dbb981',
  '#866036',
  '#68492e',
  '#ba9259',
  '#e0bd85',
  '#88653e',
];
function shade(g: CanvasGradient, colors: string[]) {
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
  return g;
}
function metal(c: Brush, angle = 0) {
  return shade(c.createConicGradient(angle, 0, 0), brass);
}
function circle(c: Brush, r: number, paint: Paint, width = 1, x = 0, y = 0) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  if (width) {
    c.strokeStyle = paint;
    c.lineWidth = width;
    c.stroke();
  } else {
    c.fillStyle = paint;
    c.fill();
  }
}
function line(c: Brush, x: number, y: number, u: number, v: number, paint: Paint, w: number) {
  c.strokeStyle = paint;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.stroke();
}
function jewel(c: Brush, x: number, y: number, r: number, cold = false) {
  const g = c.createRadialGradient(x - r * 0.38, y - r * 0.51, 0, x, y, r);
  circle(
    c,
    r,
    shade(
      g,
      cold
        ? ['#e9ddb3', '#a6b8aa', '#407075', '#163c40', '#12232a']
        : ['#faebc3', '#dcb782', '#b08043', '#523414', '#2f2319']
    ),
    0,
    x,
    y
  );
  circle(c, r, '#c69b61', 0.48, x, y);
}
function rim(c: Brush, r: number, w: number, angle = 0) {
  circle(c, r, metal(c, angle), w);
  circle(c, r + w / 2 - 0.5, metal(c, angle + 1.15), 1.4);
  circle(c, r - w / 2 + 0.5, '#2a1b14', 1.8);
  circle(c, r - w / 2 + 2.2, '#fff3be8a', 1);
}
function bezel(c: Brush, r: number, w: number, angle = 0) {
  circle(c, r, '#0d100f', w + 2);
  circle(c, r, metal(c, angle), w);
  circle(c, r + w * 0.39, '#ecd6acac', 0.48);
  circle(c, r + w * 0.21, '#403120b9', 0.31);
  circle(c, r - w * 0.19, '#462d1bcb', 0.55);
  circle(c, r - w * 0.38, metal(c, angle - 1.34), w * 0.19);
  circle(c, r - w * 0.5, '#241811', 0.38);
}
// Paint a curved Milky Way once in dial coordinates. Dust, stellar clusters
// and the engraved constellations then tilt together with the glass.
function starBelt(c: Brush) {
  const side = 1200,
    tex = sheet(side, side),
    img = tex.createImageData(side, side);
  const rnd = random(873),
    noise = noiseSource(105);
  for (let j = 0, k = 0; j < side; j++)
    for (let i = 0; i < side; i++, k += 4) {
      const x = (i - side / 2) / 3,
        y = (j - side / 2) / 3,
        r = Math.sqrt(x * x + y * y);
      if (r < 124 || r > 200) continue;
      const large = noise(x * 0.037, y * 0.037),
        fold = (large - 0.5) * 14;
      let a = x * 0.09,
        b = y * 0.09,
        density = 0,
        weight = 0.55;
      for (let f = 0; f < 6; f++) {
        density += weight * noise(a, b);
        const u = a * 1.73 + b * 1.22;
        b = b * 1.73 - a * 1.22;
        a = u;
        weight *= 0.59;
      }
      const v = (r - 177 + fold + (density - 0.73) * 10) / 16;
      const core = Math.exp(-v * v) * density * density * (0.55 + rnd() * 0.86);
      const halo = Math.exp(-v * v * 0.22) * density;
      img.data[k] = 10 + core * 77 + halo * 19;
      img.data[k + 1] = 26 + core * 96 + halo * 41;
      img.data[k + 2] = 42 + core * 97 + halo * 68;
      img.data[k + 3] = 255;
    }
  tex.putImageData(img, 0, 0);
  c.drawImage(tex.canvas, -200, -200, 400, 400);
  // 铜版星图以星点的疏密表现银河，亮星周围保留刻针划出的短芒。
  for (let i = 0; i < 27000; i++) {
    const a = rnd() * tau,
      r = i % 4 ? 174 + (rnd() + rnd() - 1) * 24 : 42 + rnd() * 157;
    const length = 0.1 + rnd() ** 6 * 0.68;
    c.fillStyle = i % 4 ? '#eae5c89e' : '#cad9dcbb';
    c.fillRect(r * cos(a), r * sin(a), length, length * 0.8);
  }
  const star = (x: number, y: number, r: number) => {
    if (r > 1) {
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4 + rnd() * 0.08;
        const l = r * (i % 2 ? 1.55 + rnd() : 2.8 + rnd() * 1.3);
        incise(c, rnd, x, y, x + l * cos(a), y + l * sin(a), '#f9dda0', 0.36);
      }
      circle(c, r + 0.36, '#091d29', 0, x, y);
      circle(c, r + 0.29, '#f1d5a4', 0.19, x, y);
    }
    circle(c, r, '#ffe4a9', 0, x, y);
  };
  // 星群按星带弧长排布，每次断笔留下独立的星座。
  const groups = [
    [
      [0, 3],
      [7, -4],
      [16, -1],
      [23, 11],
      [36, 4],
      [40, -10],
      [27, -7],
      [23, 11],
    ],
    [
      [0, 1],
      [7, -12],
      [14, 3],
      [22, -9],
      [32, 9],
    ],
    [
      [0, 8],
      [5, -9],
      [14, 3],
      [24, 6],
      [29, -6],
      [20, -11],
      [14, 3],
    ],
    [
      [0, -8],
      [8, 11],
      [21, 3],
      [29, 10],
      [34, -2],
      [21, 3],
    ],
  ];
  for (let i = 0; i < 20; i++) {
    const start = (i * tau) / 20 + 0.066;
    const points = groups[i % groups.length].map(([offset, h]) => {
      const a = start + offset / 168,
        r = 166 + h + ((i % 3) - 1) * 6;
      return { x: r * cos(a), y: r * sin(a) };
    });
    points.forEach(({ x, y }, j) => {
      if (j) incise(c, rnd, points[j - 1].x, points[j - 1].y, x, y, '#edd8a5c9', 0.44);
    });
    points.forEach(({ x, y }, j) => star(x, y, j === 1 ? 1.37 : 0.41 + rnd() * 0.55));
  }
}

function fastener(c: Brush, x: number, y: number, r: number, slot: number) {
  c.save();
  c.translate(x, y);
  circle(c, r + 0.45, '#080e11', 0);
  circle(c, r, shade(c.createLinearGradient(-r, -r, r, r), ['#efd598', '#b99865', '#472d1b', '#725735']), 0);
  circle(c, r * 0.78, '#523623', 0.25);
  c.rotate(slot);
  line(c, -r * 0.72, 0.17, r * 0.72, 0.17, '#f4d4999e', r * 0.34);
  line(c, -r * 0.72, 0, r * 0.72, 0, '#24190f', r * 0.32);
  c.restore();
}
// 离开页面后只保留底板的像素，返回首页可复用，画布随页面释放。
let facePrint: ImageData | undefined;
function mapFace(size: number) {
  const c = sheet(size, size);
  if (facePrint && facePrint.width === size) {
    c.putImageData(facePrint, 0, 0);
    return c.canvas;
  }
  c.scale(size / 570, size / 570);
  c.translate(285, 285);
  const rand = random(1701);
  circle(
    c,
    radius,
    shade(c.createRadialGradient(0, 0, 0, 0, 0, radius), [
      '#101a25',
      '#203339',
      '#152839',
      '#244154',
      '#101d26',
    ]),
    0
  );
  starBelt(c);
  for (let i = 1; i <= 16; i++) {
    c.setLineDash(i % 3 ? [0.8 + rand(), 1 + rand()] : []);
    circle(c, 40 + i * 9.6, '#e5c89481', 0.27);
  }
  c.setLineDash([]);
  for (let i = 0; i < 96; i++) {
    const a = (i * tau) / 96;
    incise(
      c,
      rand,
      36 * cos(a),
      36 * sin(a),
      199 * cos(a),
      199 * sin(a),
      i % 4 ? '#c7bf9d4a' : '#ffe4bb91',
      i % 4 ? 0.18 : 0.38
    );
    if (i % 2 === 0)
      for (const r of [69, 95, 136, 155, 194]) circle(c, 0.73, '#f4d3a0ba', 0.27, r * cos(a), r * sin(a));
  }

  for (const r of [63, 93, 131, 199, 215, 270]) {
    circle(c, r - 1.7, '#00061da6', 3);
    circle(c, r + 0.5, '#ffe5b9bf', 0.38);
  }
  // Engine-turned pattern in the recessed plate around the central spindle.
  c.save();
  for (let i = 0; i < 90; i++) {
    c.rotate(tau / 90);
    c.beginPath();
    c.ellipse(69, 0, 21, 5, 0.31, 0, tau);
    c.strokeStyle = '#d6b6847a';
    c.lineWidth = 0.22;
    c.stroke();
  }
  c.restore();
  bezel(c, 131, 5.6, 0.16);
  bezel(c, 96, 3.3, 0.7);
  circle(c, 113, '#101c20e6', 29);
  const roman = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '12px Georgia, "Times New Roman",serif';
  roman.forEach((s, i) => {
    c.save();
    c.rotate((tau * i) / 12);
    c.fillStyle = '#000619';
    c.fillText(s, 0.5, -110);
    c.fillStyle = '#edcd95';
    c.fillText(s, 0, -111);
    c.rotate(PI / 12);
    fastener(c, 0, -111, 1.58, rand() * PI);
    c.restore();
  });
  for (let i = 0; i < 360; i++) {
    const a = (i * tau) / 360,
      major = i % 6 === 0;
    const tick = (r: number, n: number, w: number, color: string) => {
      const depth = n * (0.88 + rand() * 0.2),
        s = a + (rand() - 0.5) * 0.0021;
      incise(c, rand, r * cos(a), r * sin(a), (r - depth) * cos(s), (r - depth) * sin(s), color, w);
    };
    tick(127, major ? 5.8 : 2.9, major ? 0.72 : 0.33, '#ebd2a4b8');
    tick(198, major ? 6.7 : 2.4, major ? 0.56 : 0.28, '#f6db9eb8');
    tick(211, major ? 6 : 3, major ? 0.46 : 0.25, '#e7dfff91');
    tick(270, i % 30 === 0 ? 16 : major ? 11 : 6, major ? 1.06 : 0.5, major ? '#ffe0ab' : '#d6bf94d6');
    if (i % 30 === 0) fastener(c, 251 * cos(a), 251 * sin(a), 1.42, rand() * PI);
  }
  // Midnight-blue chapter ring. Keep a quiet band for the six live titles.
  const enamel = c.createRadialGradient(0, 0, 213, 0, 0, 273);
  circle(c, 243, shade(enamel, ['#070f11cb', '#1c343e88', '#1b39443d', '#3c5c642a', '#1f1d0e38']), 58);
  for (let i = 0; i < 3500; i++) {
    const a = rand() * tau,
      r = 214 + rand() * 55,
      l = rand() ** 4;
    c.fillStyle = 'rgba(227,207,165,' + (0.12 + l * 0.64) + ')';
    c.fillRect(r * cos(a), r * sin(a), 0.18 + l * 0.52, 0.18 + l * 0.52);
  }
  circle(c, 251, '#ccaa7885', 0.25);
  circle(c, 219, '#ffcd975c', 0.38);
  bezel(c, 200, 3.4, -0.46);
  bezel(c, 214, 2.8, 0.17);
  bezel(c, 274, 7.2, 0.12);
  circle(c, 278, '#fff0ce', 0.55);
  circle(c, 269.6, metal(c, 0.65), 0.66);
  for (const [r, width] of [
    [96, 3.3],
    [131, 5.6],
    [200, 3.4],
    [214, 2.8],
    [274, 7.2],
  ]) {
    burnish(c, r, width, rand);
  }
  // 在表圈上交替排布紧固螺钉与斜刻边饰。
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.14) * tau) / 24;
    fastener(c, 274 * cos(a), 274 * sin(a), 2.16, rand() * PI);
    if (i % 2 === 0) fastener(c, 131 * cos(a), 131 * sin(a), 1.56, rand() * PI);
  }
  for (let i = 0; i < 960; i++) {
    const a = (i * tau) / 960,
      b = a + 0.006;
    line(
      c,
      271.9 * cos(a),
      271.9 * sin(a),
      273.5 * cos(b),
      273.5 * sin(b),
      '#271708a8',
      0.22 + rand() * 0.23
    );
  }
  // 露铜多集中在漆面接缝，沿着滚边形成不连续的亮线。
  for (const r of [92, 99, 126, 136, 197, 217, 268]) {
    for (let i = 0; i < r * 1.7; i++) {
      const a = rand() * tau,
        n = r + (rand() - 0.5) * (rand() ** 3 * 11 + 2);
      c.beginPath();
      c.arc(0, 0, n, a, a + (rand() ** 3 * 11) / r);
      c.strokeStyle = i % 3 ? '#daa96665' : '#050b1399';
      c.lineWidth = 0.07 + rand() ** 3 * 0.64;
      c.stroke();
    }
  }
  for (let i = 0; i < 1150; i++) {
    const a = rand() * tau,
      r = 54 + rand() * 215;
    const x = r * cos(a),
      y = r * sin(a);
    const direction = rand() * PI;
    const n = 1 + rand() ** 6 * 22;
    incise(
      c,
      rand,
      x,
      y,
      x + cos(direction) * n,
      y + sin(direction) * n,
      i % 3 ? '#03070aa8' : '#e0c4978c',
      rand() * 0.25 + 0.06
    );
  }
  facePrint = etch(c, 1793);
  return c.canvas;
}

function pinion(teeth: number) {
  const r = teeth * 1.65;
  const path = new Path2D();
  for (let i = 0; i < teeth; i++)
    for (const [off, dr] of [
      [0, -3],
      [0.15, 3],
      [0.47, 3],
      [0.63, -3],
    ]) {
      const a = ((i + off) * tau) / teeth;
      path.lineTo(cos(a) * (r + dr), sin(a) * (r + dr));
    }
  path.closePath();
  path.moveTo(r - 7, 0);
  path.arc(0, 0, r - 7, 0, tau);
  for (let i = 0; i < 6; i++) {
    const a = (tau * i) / 6;
    path.moveTo(cos(a - 0.34) * 6, sin(a - 0.34) * 6);
    for (const [offset, dist] of [
      [-0.06, r - 7],
      [0.06, r - 7],
      [0.34, 6],
    ])
      path.lineTo(cos(a + offset) * dist, sin(a + offset) * dist);
    path.closePath();
  }
  return path;
}
function makeWheel(count: number, path: Path2D) {
  const r = count * 1.65,
    diameter = 2 * Math.ceil(r + 8);
  return impression(diameter, diameter, count, (c) => {
    const gold = metal(c, 1.78);
    c.fillStyle = gold;
    c.fill(path, 'evenodd');
    c.lineWidth = 0.5;
    c.strokeStyle = '#ecd097ad';
    c.stroke(path);
    circle(c, r - 4.3, '#3e2e1ea6', 0.72);
    circle(c, r - 4.8, '#efd395aa', 0.4);
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3;
      line(c, 6 * cos(a), 6 * sin(a), (r - 8) * cos(a), (r - 8) * sin(a), '#45322299', 0.62);
      fastener(c, (r - 5.2) * cos(a), (r - 5.2) * sin(a), 1.14, a + 0.24);
    }
    circle(c, 8, gold, 0);
    fastener(c, 0, 0, 5.3, 1.07);
    burnish(c, r - 3, 5, random(count));
  });
}
function makeBase(c: Brush) {
  const rnd = random(808);
  bezel(c, 48, 5.7, 0.55);
  burnish(c, 48, 5.7, rnd);
  circle(c, 45, '#122027', 0);
  circle(c, 43.8, '#ca985e', 0.4);
  for (let i = 0; i < 60; i++) {
    const a = (i * tau) / 60;
    const r = i % 5 === 0 ? 32 : 39;
    incise(c, rnd, r * cos(a), r * sin(a), 44 * cos(a), 44 * sin(a), '#edca85', i % 5 === 0 ? 1.5 : 0.68);
  }
}

function makeHand(length: number, w: number, active = false) {
  const end = length - w * 2.25;
  const shape = new Path2D();
  shape.moveTo(-28, 0);
  shape.lineTo(40, -w * 0.54);
  shape.lineTo(end, -w * 0.25);
  shape.lineTo(end - 3, -w);
  shape.lineTo(length, 0);
  shape.lineTo(end - 3, w);
  shape.lineTo(end, w * 0.25);
  shape.lineTo(40, w * 0.54);
  shape.closePath();
  const paint = impression(length * 2 + 6, 18, length, (c) => {
    const color = shade(
      c.createLinearGradient(0, -w, 0, w),
      active
        ? ['#664023', '#cf9f5d', '#f9dc98', '#d6aa68', '#6c4824']
        : ['#452d16', '#b58749', '#f4d28e', '#906836', '#bd915c']
    );
    c.fillStyle = color;
    c.fill(shape);
    c.lineWidth = 0.33;
    c.strokeStyle = '#1f1c13';
    c.stroke(shape);
    const rnd = random(length);
    incise(c, rnd, 20, 0, length - 3, 0, '#f3e5be', 0.5);
    if (active) {
      c.beginPath();
      c.moveTo(21, 0);
      c.lineTo(53, -1.5);
      c.lineTo(end - 2, 0);
      c.lineTo(53, 1.5);
      c.closePath();
      c.fillStyle = '#173640';
      c.fill();
      incise(c, rnd, 51, 0, end - 6, 0, '#e2c385', 0.37);
      jewel(c, end, 0, 2.42, true);
    }
  });
  return { paint, shape, length };
}
function makeArmillary() {
  const r = globeRadius;
  const globe = impression(48, 48, 3001, (c) => {
    const rnd = random(110);
    const ball = shade(c.createRadialGradient(-0.56 * r, -0.6 * r, 0, 0, 0, r), [
      '#aebfae',
      '#769598',
      '#476876',
      '#24434d',
      '#142f3e',
      '#0b1a21',
      '#365357',
    ]);
    circle(c, r, ball, 0);
    c.save();
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.clip();
    c.rotate(-0.57);
    // 用两组弧形排线压出球面背光的一侧。
    for (let i = 0; i < 78; i++) {
      const y = i * 0.56 - r,
        q = i / 78;
      c.beginPath();
      c.moveTo(-r, y - 5);
      c.quadraticCurveTo(-2, y + 7, r, y - 4);
      c.strokeStyle = '#02131699';
      c.lineWidth = 0.07 + q * q * 0.5;
      c.stroke();
    }
    for (let i = 0; i < 38; i++) {
      const x = 1.15 * i - r;
      incise(c, rnd, x - 2, 11 + rnd() * 6, x + 5, 23, '#11212599', 0.29);
    }
    for (let i = 0; i < 245; i++) {
      const x = (rnd() - 0.5) * r * 2,
        y = (rnd() - 0.5) * r * 2;
      circle(c, 0.06 + 0.34 * rnd() ** 5, '#ffe3aeac', 0, x, y);
    }
    for (let i = -3; i <= 3; i++) {
      const y = i * r * 0.26;
      c.beginPath();
      c.moveTo(-r, y - 1.6);
      c.quadraticCurveTo(0, y + 2.7, r, y - 1.6);
      c.strokeStyle = '#ebcc8899';
      c.lineWidth = i === 0 ? 0.52 : 0.26;
      c.stroke();
    }
    c.restore();
    circle(c, r, metal(c, 0.9), 1.14);
  });
  function makeHoops(front: boolean) {
    const band = (r: number, h: number, w: number) =>
      impression(2 * r + 6, 2 * h + 6, front ? 731 : 658, (c) => {
        const start = front ? 0 : PI;
        c.beginPath();
        c.ellipse(0, 0, r, h, 0, start, start + PI);
        c.lineWidth = w + 1.1;
        c.strokeStyle = '#111c1e';
        c.stroke();
        c.lineWidth = w;
        c.strokeStyle = metal(c, 1.68);
        c.stroke();
        if (w < 1) return;
        for (let i = 0; i < 54; i++) {
          const a = start + (i * PI) / 54,
            d = i % 6 === 0 ? w * 0.51 : w * 0.1;
          line(
            c,
            (r - d) * cos(a),
            (h - d) * sin(a),
            (r + w * 0.45) * cos(a),
            (h + w * 0.45) * sin(a),
            '#372010bd',
            0.31
          );
        }
      });
    const meridian = band(30, 18, 2.2),
      ecliptic = band(39, 12, 2.9),
      wire = band(43, 13, 0.91);
    return (c: Brush, tilt: number) => {
      meridian(c, -1.16);
      ecliptic(c, tilt);
      wire(c, tilt);
    };
  }
  const back = makeHoops(false),
    front = makeHoops(true);
  return (c: Brush, phase: number) => {
    const tilt = -0.38 + sin(phase * 0.2) * 0.17;
    back(c, tilt);
    globe(c);
    c.save();
    c.rotate(-0.57);
    c.setLineDash([1.4, 0.4]);
    c.lineWidth = 0.32;
    c.strokeStyle = '#fce3aabf';
    for (let i = 0; i < 8; i++) {
      const longitude = phase * 0.1 + (i * PI) / 8;
      c.beginPath();
      for (let j = 0; j <= 36; j++) {
        const a = (j / 36 - 0.5) * PI;
        c.lineTo(cos(a) * r * sin(longitude), sin(a) * r);
      }
      c.stroke();
    }
    c.restore();
    front(c, tilt);
    for (const k of [-1, 1]) {
      fastener(c, k * 39 * cos(tilt), k * 39 * sin(tilt), 1.92, tilt + 0.3);
      fastener(c, k * 30 * cos(-1.16), k * 30 * sin(-1.16), 1.55, -0.25);
    }
    const a = phase * 0.3 + 1.7,
      u = 43 * cos(a),
      v = 13 * sin(a);
    if (v > 0 || Math.abs(u) > 22)
      jewel(c, u * cos(tilt) - v * sin(tilt), v * cos(tilt) + u * sin(tilt), 1.1);
  };
}

const pinRadius = 204;
function makeCompass() {
  const marker = impression(24, 12, 217, (c) => {
    c.beginPath();
    c.moveTo(-9.5, 0);
    c.lineTo(0, -4.1);
    c.lineTo(9.5, 0);
    c.lineTo(0, 4.1);
    c.closePath();
    c.fillStyle = metal(c);
    c.fill();
    c.strokeStyle = '#d7b985';
    c.lineWidth = 0.46;
    c.stroke();
    circle(c, 3.54, '#142522', 0);
    jewel(c, 0, 0, 2.65, true);
    line(c, -8, 0, -4.4, 0, '#3d2b1a', 0.47);
    line(c, 4.4, 0, 8, 0, '#3d2b1a', 0.47);
  });
  return (c: Brush, angles: number[], pointer: number, index: number | null, active: boolean) => {
    const half = (angles[1] - angles[0]) * 0.5;
    // Draw only the separators between stops, leaving the type horizontal.
    for (let i = 1; i < angles.length; i++) {
      c.save();
      c.rotate((angles[i - 1] + angles[i]) / 2);
      line(c, 219, 0, 255, 0, '#c6ab7882', 0.47);
      jewel(c, 236, 0, 1.14);
      c.restore();
    }
    if (index !== null) {
      c.save();
      c.rotate(pointer);
      const light = shade(c.createLinearGradient(83, 0, 275, 0), [
        '#a5bcc300',
        '#d8b06d08',
        active ? '#dbad5970' : '#f5b94627',
        '#fbcc753f',
      ]);
      c.beginPath();
      c.arc(0, 0, rings.lip, -half, half);
      c.arc(0, 0, rings.sky, half, -half, true);
      c.closePath();
      c.fillStyle = light;
      c.fill();
      c.beginPath();
      c.arc(0, 0, rings.lip, -half, half);
      c.strokeStyle = '#ffe0a2cf';
      c.lineWidth = 1.24;
      c.stroke();
      c.restore();
    }
    for (const a of angles) {
      c.save();
      c.rotate(a);
      c.translate(pinRadius, 0);
      marker(c);
      c.restore();
    }
  };
}
export function instrument(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!,
    luna = document.createElement('canvas'),
    shell = sheet(1, 1);
  let projection: Projection | undefined;
  moon(luna);
  const wheels = [
    { x: -134, y: -28, count: 29, phase: 0 },
    { x: -142, y: 49, count: 18, phase: 0.14 },
    { x: -116, y: 95, count: 14, phase: 0.38 },
  ].map((w) => {
    const path = pinion(w.count);
    return { ...w, path, paint: makeWheel(w.count, path) };
  });
  const armillary = makeArmillary(),
    base = impression(108, 108, 156, makeBase);
  const hour = makeHand(87, 4.7),
    minute = makeHand(121, 3.4),
    needle = makeHand(200, 5.85, true),
    compass = makeCompass();
  const foot = [5, 8, 11, 14].map((level) => {
    const r = 34 - level * 0.72;
    const paint = impression(68, 68, level, (c) => {
      circle(c, r, '#101e1e', 0);
      if (level === 5 || level === 14) rim(c, r, 3.1, 0.17);
      else bezel(c, r, 1.4, 0.7);
      burnish(c, r, 2, random(128 + level));
    });
    return { level, paint };
  });
  let face: HTMLCanvasElement;
  let density = 1;
  function resize(unit: number) {
    density = Math.min(devicePixelRatio, 2);
    // 小屏按实际投影分辨率制版。窗口放大只需升级一次。
    const size = Math.max(facePrint?.width ?? 0, unit * density <= 2.5 ? 1425 : 2052);
    if (!face || face.width < size) face = mapFace(size);
    shell.canvas.width = canvas.width = Math.round(canvas.clientWidth * density);
    shell.canvas.height = canvas.height = Math.round(canvas.clientHeight * density);
    projection = undefined;
  }

  function render(
    p: Projection,
    layout: DialLayout,
    t: number,
    pointer: number,
    index: number | null,
    active: boolean,
    phase: number
  ) {
    const { unit, cx, cy, angles, compact } = layout;
    const u = unit * density;
    const ox = cx * density,
      oy = cy * density;
    // 视角不动时，重用已经完成遮挡、铜壁和接缝阴影的静态层。
    if (projection !== p) {
      shell.resetTransform();
      shell.clearRect(0, 0, canvas.width, canvas.height);
      shell.setTransform(u, 0, 0, u, ox, oy);
      paintCase(shell, p, face);
      projection = p;
    }
    c.resetTransform();
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.drawImage(shell.canvas, 0, 0);
    c.setTransform(u, 0, 0, u, ox, oy);
    const plane = (z: number) => {
      c.save();
      c.transform(...p.plane(z));
    };

    c.save();
    opening(c, p, rings.sky, levels.table);
    for (let i = 0; i < 48; i++) {
      const r = 145 + ((i * 49) % 52),
        a = i * 2.41;
      const [x, y] = p.project(r * cos(a), r * sin(a), levels.sky);
      glint(
        c,
        x,
        y,
        (compact ? 0.57 : 0.22) + (0.5 + 0.5 * cos(phase * 1.26 + i * 217)) * (i % 4 === 0 ? 0.68 : 0.44),
        i % 3 === 0
      );
    }
    c.restore();

    // 机芯沉入时圈下方。轮齿的阴影、侧缘与正面使用同一份齿形。
    c.save();
    opening(c, p, rings.works, levels.hour);
    const turns = wheels.map(
      (w, i) => w.phase + ((i % 2 ? -1 : 1) * phase * 0.17 * wheels[0].count) / w.count
    );
    const gearTop = -10;
    for (const z of [levels.works, -15, -14, -13, -12, -11, gearTop]) {
      plane(z);
      if (z === levels.works) c.translate(6, 7);
      c.scale(0.49, 0.49);
      wheels.forEach((wheel, i) => {
        c.save();
        c.translate(wheel.x, wheel.y);
        c.rotate(turns[i]);
        if (z === gearTop) wheel.paint(c);
        else {
          c.fillStyle =
            z === levels.works ? '#020509ae' : z === -15 ? '#89663e' : z < -12 ? '#312719' : '#654929';
          c.fill(wheel.path, 'evenodd');
        }
        c.restore();
      });
      c.restore();
    }
    plane(levels.works);
    circle(c, 58, shade(c.createRadialGradient(7, 7, 43, 7, 7, 58), ['#02060adc', '#02060a00']), 0, 7, 7);
    c.restore();
    wall(c, p, rings.pedestal, levels.works, levels.hour, false);
    plane(levels.hour);
    base(c);
    c.restore();
    c.restore();

    const ma = (t / 43200) * tau - 0.98,
      mx = cos(ma) * 164,
      my = sin(ma) * 164;
    plane(levels.sky);
    circle(
      c,
      22,
      shade(c.createRadialGradient(mx + 8, my + 10, 5, mx + 8, my + 10, 22), ['#010609bc', '#03111600']),
      0,
      mx + 8,
      my + 10
    );
    c.restore();
    const [moonX, moonY] = p.project(mx, my, 1);
    c.drawImage(luna, moonX - 17, moonY - 17, 34, 34);

    // 同一根针跨过不同深度的接收面，影子沿入射光方向在每一级重新落位。
    function sweep(hand: ReturnType<typeof makeHand>, angle: number, z: number) {
      const cast = (receiver: number, r: number, inner: number) => {
        plane(receiver);
        annulus(c, inner, r);
        const gap = z - receiver;
        c.translate(gap * 0.38, gap * 0.42);
        c.rotate(angle);
        c.fillStyle = `rgba(1,5,11,${Math.max(0.09, 0.53 - gap * 0.029)})`;
        c.shadowColor = '#02030ac0';
        c.shadowBlur = Math.min(14, gap * u * 0.27);
        c.fill(hand.shape);
        c.restore();
      };
      c.save();
      opening(c, p, rings.works, levels.hour);
      cast(levels.works, rings.works, rings.pedestal);
      c.restore();
      if (hand.length > rings.works) cast(levels.hour, rings.hour, rings.works);
      if (hand.length > rings.hour) {
        c.save();
        opening(c, p, rings.sky, levels.table);
        cast(levels.sky, rings.sky, rings.hour);
        c.restore();
      }
      plane(z - 1.35);
      c.rotate(angle);
      c.fillStyle = '#402617';
      c.fill(hand.shape);
      c.restore();
      plane(z);
      hand.paint(c, angle);
      c.restore();
    }
    sweep(hour, (t * tau) / 43200 - PI / 2, -5);
    sweep(minute, (t * tau) / 3600 - PI / 2, -3);
    plane(-1.5);
    c.rotate((t * tau) / 60 - PI / 2);
    line(c, -48, 0, 161, 0, '#c08050', 0.69);
    circle(c, 3, '#b27c49', 0.81, -48);
    jewel(c, 160, 0, 1.22);
    c.restore();
    if (index !== null) sweep(needle, pointer, levels.table);
    plane(levels.table);
    compass(c, angles, pointer, index, active);
    c.restore();
    if (index !== null) {
      const a = angles[index];
      const [x, y] = p.project(pinRadius * cos(a), pinRadius * sin(a), levels.table);
      glint(c, x, y, active ? 2.46 : 1.62, true);
    }
    wall(c, p, 31, levels.hour, 5, false);
    for (const { level, paint } of foot) {
      plane(level);
      paint(c);
      c.restore();
    }
    const { hub } = p;
    c.save();
    c.translate(hub.x, hub.y);
    c.scale(hub.scale, hub.scale);
    armillary(c, phase);
    c.restore();
  }
  return { render, resize };
}
