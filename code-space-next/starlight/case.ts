import { rimRadius, tau, type Projection } from './navigation.ts';

type Brush = CanvasRenderingContext2D;
const { PI, sin, cos } = Math;

// 高度以拨针和目录为零。半径与铜版星图上的五条分界线一致。
export const levels = { back: -34, works: -24, sky: -14, hour: -7, table: 0, lip: 8 } as const;
export const rings = { pedestal: 50, works: 94, hour: 134, sky: 198, lip: 269.6 } as const;

export function annulus(c: Brush, inner: number, outer: number) {
  c.beginPath();
  c.arc(0, 0, outer, 0, tau);
  if (inner) {
    c.moveTo(inner, 0);
    c.arc(0, 0, inner, 0, tau, true);
  }
  c.clip('evenodd');
}

// 在视线方向的局部坐标里，圆筒的两条边界是相同圆弧沿轴向的平移。
// 外壁只看见近半圈，凹槽内壁则只看见远半圈。
export function wall(c: Brush, p: Projection, r: number, bottom: number, top: number, inside: boolean) {
  c.save();
  c.rotate(p.roll);
  c.scale(1, p.cp);
  const y0 = -p.drop * top,
    y1 = -p.drop * bottom;
  const start = inside ? PI : 0;
  const arc = (h: number) => y0 + (y1 - y0) * h;
  const strip = (from: number, to: number, color: string | CanvasGradient) => {
    c.beginPath();
    c.arc(0, arc(from), r, start, start + PI);
    c.arc(0, arc(to), r, start + PI, start, true);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  };

  const copper = c.createLinearGradient(-r, 0, r, 0);
  const palette = inside
    ? [
        '#161819',
        '#584530',
        '#937048',
        '#34271d',
        '#21312d',
        '#745333',
        '#c09053',
        '#775233',
        '#3c2a20',
        '#191d1b',
      ]
    : [
        '#130f0e',
        '#905e35',
        '#deb071',
        '#80603f',
        '#433321',
        '#30403a',
        '#a9814c',
        '#725136',
        '#372419',
        '#151314',
      ];
  palette.forEach((s, i) => copper.addColorStop(i / (palette.length - 1), s));
  strip(0, 1, copper);
  c.clip();
  strip(0, 0.16, '#100c09ba');
  strip(0.16, 0.2, '#f2c4786e');
  strip(0.2, 0.27, '#382414a1');
  strip(0.73, 0.82, '#0a080ab8');
  strip(0.82, 0.865, '#dbb28478');
  strip(0.865, 1, '#0f0c0b96');
  // 每道直纹固定在铜壁的方位上。改变视角时不会沿圆周滑动。
  const count = Math.round((r * tau) / (r < 100 ? 1.38 : 1.82));
  for (const highlight of [false, true]) {
    c.beginPath();
    for (let i = 0; i < count; i++) {
      const wear = sin(i * 21.781 + r);
      const angle = (tau * (i + wear * 0.059)) / count - p.roll;
      const s = sin(angle);
      if (s < 0 !== inside) continue;
      const x = r * cos(angle),
        y = r * s;
      const nick = sin(i * 131.75) * 0.077;
      const offset = highlight ? 0.36 : 0;
      c.moveTo(x + offset, y + arc(i % 8 === 0 ? 0.15 : 0.27 + nick));
      c.lineTo(x + offset + wear * 0.11, y + arc(0.74 + nick * 0.5));
    }
    c.lineWidth = highlight ? 0.18 : 0.62;
    c.strokeStyle = highlight ? '#f6ce8778' : '#140e0b9c';
    c.stroke();
  }
  // 暗部紧贴接缝，外圈边口接到天光。
  if (inside) {
    strip(0, 0.36, '#060b10a3');
    strip(0.36, 0.76, '#0e151941');
  } else strip(0.56, 1, '#080b1055');
  strip(0.011, 0.045, '#fad99c98');
  strip(0.958, 1, '#050909d4');
  c.restore();
}

// 沿光线把上一层的开口投到下层。向光一侧的边缘留下较宽的投影。
function recess(c: Brush, inner: number, outer: number, height: number) {
  const length = height * 0.55;
  const shadow = c.createRadialGradient(length, length * 0.7, 0, length, length * 0.7, outer + 1);
  shadow.addColorStop(0, '#03080f00');
  shadow.addColorStop(1 - (height * 0.75 + 3) / outer, '#03080f00');
  shadow.addColorStop(1 - 3 / outer, '#0209108c');
  shadow.addColorStop(1, '#02070aab');
  c.fillStyle = shadow;
  c.fillRect(-outer, -outer, 2 * outer, 2 * outer);
  const seal = c.createRadialGradient(0, 0, inner, 0, 0, outer);
  if (inner) {
    seal.addColorStop(0, '#05080bcc');
    seal.addColorStop(0.14, '#03070d00');
  }
  seal.addColorStop(0.82, '#02050a00');
  seal.addColorStop(1, '#02050a9e');
  c.fillStyle = seal;
  c.fillRect(-outer, -outer, outer * 2, outer * 2);
}

export function paintCase(c: Brush, p: Projection, atlas: HTMLCanvasElement) {
  const top = (inner: number, outer: number, z: number, shadeDepth = 0) => {
    c.save();
    c.transform(...p.plane(z));
    annulus(c, inner, outer);
    const s = atlas.width / 570;
    c.drawImage(
      atlas,
      (285 - outer) * s,
      (285 - outer) * s,
      2 * outer * s,
      2 * outer * s,
      -outer,
      -outer,
      2 * outer,
      2 * outer
    );
    if (shadeDepth > 0) recess(c, inner, outer, shadeDepth);
    c.restore();
  };
  const { back, lip, table, sky, hour, works } = levels;
  c.save();
  c.transform(...p.plane(table));
  c.beginPath();
  c.arc(0, 0, rimRadius, 0, tau);
  c.fillStyle = '#110f0d';
  c.fill();
  c.restore();

  top(0, rings.works, works, hour - works);
  top(rings.hour, rings.sky, sky, table - sky);
  wall(c, p, rings.works, works, hour, true);
  wall(c, p, rings.hour, sky, hour, false);
  top(rings.works, rings.hour, hour);
  wall(c, p, rings.sky, sky, table, true);
  top(rings.sky, rings.lip, table, lip - table);
  wall(c, p, rings.lip, table, lip, true);
  wall(c, p, rimRadius, back, lip, false);
  top(rings.lip, rimRadius, lip);
  c.save();
  c.transform(...p.plane(lip));
  c.setLineDash([8, 2, 0.45, 1.4]);
  c.beginPath();
  c.arc(0, 0, 285, 0, tau);
  c.strokeStyle = '#dfc08a88';
  c.lineWidth = 0.35;
  c.stroke();
  c.restore();
}

// 运动件只能通过上方的开口被看见。椭圆与相应高度的平面使用同一投影。
export function opening(c: Brush, p: Projection, r: number, z: number) {
  c.beginPath();
  c.ellipse(p.zx * z, p.zy * z, r, r * p.cp, p.roll, 0, tau);
  c.clip();
}
