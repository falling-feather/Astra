export const stops = [
  { label: 'Python', href: '#/learn/python' },
  { label: 'C 语言', href: '#/learn/c' },
  { label: 'Java', href: '#/learn/java' },
  { label: '程序追踪', href: '#/trace/c/functions' },
  { label: '算法空间', href: '#/algorithms/dfs' },
  { label: '助教工作台', href: '#/assistant' },
];
export const tau = Math.PI * 2;
export const rimRadius = 278;
export const letterRadius = 239;
export const globeRadius = 21.5;
const globeHeight = 34;
export const arcTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

// 台面直径可以超出视口。目录、投影和拾取共用可见弧段的刻度。
export function dialLayout(width: number, height: number) {
  const ratio = height / width,
    compact = width < 700 || ratio > 1.3;
  const degrees = Math.PI / 180;
  if (compact) {
    return {
      compact,
      cx: width * 0.5,
      cy: height * 0.574,
      unit: (width * 0.58) / rimRadius,
      pitch: Math.acos(Math.min(0.85, 0.5 * ratio)),
      roll: 0,
      angles: [-136, -90, -44, 44, 90, 136].map((a) => a * degrees),
    };
  }
  const start = -91,
    end = Math.min(-8, -20 + (ratio - 0.5) * 21);
  return {
    compact,
    cx: width * 0.255,
    cy: height * 0.694,
    unit: (width * 0.82) / rimRadius,
    pitch: Math.acos(0.62 * ratio),
    roll: 0.6 * ratio,
    angles: stops.map((_, i) => (start + ((end - start) * i) / (stops.length - 1)) * degrees),
  };
}
export type DialLayout = ReturnType<typeof dialLayout>;

export function stationAt(angle: number, angles: number[]) {
  let nearest = 0,
    distance = Infinity;
  for (const [i, a] of angles.entries()) {
    const delta = Math.abs(arcTo(a, angle));
    if (delta < distance) {
      distance = delta;
      nearest = i;
    }
  }
  // 窄屏可拨整圈。横屏只在可见弧段的两端各多留半格。
  const arc = angles[angles.length - 1] - angles[0];
  if (arc < Math.PI && distance > arc / (angles.length - 1) / 2) return null;
  return nearest;
}

// Orthographic projection of the dial. Its face is z = 0. Apply exactly the
// inverse of the two planar axes when hit-testing a pointer on that face.
export function projector(pitch: number, roll: number) {
  const cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    cr = Math.cos(roll),
    sr = Math.sin(roll);
  const a = cr * cr + sr * sr * cp,
    b = cr * sr * (1 - cp),
    d = sr * sr + cr * cr * cp,
    // 窄长窗口从低处看盘面，适当压低壁高，给星图和刻度留出视线。
    rise = sp * Math.min(1.12, cp * 1.84),
    zx = sr * rise,
    zy = -cr * rise;
  return {
    a,
    b,
    d,
    zx,
    zy,
    cp,
    roll,
    drop: rise / cp,
    hub: { x: zx * globeHeight, y: zy * globeHeight, scale: Math.min(1, cp * 2.18) },
    plane(z: number): [number, number, number, number, number, number] {
      return [a, b, b, d, zx * z, zy * z];
    },
    project(x: number, y: number, z: number): [number, number] {
      return [a * x + b * y + zx * z, b * x + d * y + zy * z];
    },
    onFace(x: number, y: number): [number, number] {
      return [(x * d - y * b) / cp, (y * a - x * b) / cp];
    },
  };
}
export type Projection = ReturnType<typeof projector>;
export function dialPoint(camera: Projection, x: number, y: number, angles: number[]) {
  const [u, v] = camera.onFace(x, y);
  const angle = Math.atan2(v, u),
    radius = Math.hypot(u, v);
  const { hub } = camera;
  const inHub = radius < 68 || Math.hypot(x - hub.x, y - hub.y) <= globeRadius * hub.scale;
  return { angle, radius, index: inHub ? null : stationAt(angle, angles) };
}
