import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getLesson } from '../../src/content/curriculum.ts';
import { parseRoute } from '../../src/model/navigation.ts';
import { openDraft, editDraft, traceURL, traceSource, controls } from '../program.ts';
import {
  projector,
  stops,
  dialLayout,
  stationAt,
  dialPoint,
  letterRadius,
  rimRadius,
} from '../navigation.ts';
import { levels, rings } from '../case.ts';
import { transition } from '../transition.ts';
import { example } from '../model.ts';

test('从低视角到正视，星盘侧壁接到对应水平面，星图与时圈不会被外缘盖住', () => {
  for (const [width, height] of [
    [1920, 630],
    [1280, 646],
    [819, 823],
    [768, 960],
    [390, 780],
  ]) {
    const { pitch, roll } = dialLayout(width, height);
    for (const offset of [-0.035, 0, 0.035]) {
      const camera = projector(pitch + offset, roll + offset);
      const { drop } = camera;
      const near = (r, z) => r + drop * z;
      const visibleStarWidth = near(rings.sky, levels.sky) - near(rings.hour, levels.hour);
      assert.ok(visibleStarWidth > 44, '凹槽必须保留足够的星图');
      assert.ok(near(rings.works, levels.works) > rings.pedestal, '机芯槽底不能被底座完全挡住');
      const angle = camera.roll - Math.PI / 2;
      for (const [radius, z] of [
        [rings.sky, levels.sky],
        [rings.works, levels.works],
        [rings.lip, levels.lip],
      ]) {
        const x = radius * Math.cos(angle),
          y = radius * Math.sin(angle);
        const [sx, sy] = camera.project(x, y, z);
        assert.ok(Math.abs(Math.hypot(sx, sy) - near(radius, z) * camera.cp) < 1e-6);
        const [a, b, c, d, e, f] = camera.plane(z);
        assert.deepEqual([a * x + c * y + e, b * x + d * y + f], [sx, sy]);
      }
      const [x, y] = camera.project(0, 0, levels.sky);
      assert.ok(Math.hypot(x, y) > 3, '目录圈与星图需要可见的高差');
    }
  }
});

test('倾斜方向变化时，六个目录的空间投影均可反推出原刻度', () => {
  assert.deepEqual(
    stops.map((s) => s.href),
    ['#/learn/python', '#/learn/c', '#/learn/java', '#/trace/c/functions', '#/algorithms/dfs', '#/assistant']
  );
  for (const [w, h] of [
    [1920, 710],
    [1280, 646],
    [1024, 694],
    [819, 823],
    [768, 960],
    [664, 680],
    [390, 780],
    [320, 665],
  ]) {
    const { cx, cy, unit, pitch, roll, angles, compact } = dialLayout(w, h);
    assert.equal(angles.length, stops.length);
    assert.equal(stationAt(Math.PI + 0.01, angles), stationAt(-Math.PI + 0.01, angles));
    const camera = projector(pitch, roll);
    const positions = angles.map((a, i) => {
      const point = camera.project(Math.cos(a) * letterRadius, Math.sin(a) * letterRadius, 0);
      const hit = dialPoint(camera, ...point, angles);
      assert.equal(hit.index, i);
      assert.ok(Math.abs(hit.radius - letterRadius) < 1e-5);
      assert.equal(stationAt(a + Math.PI * 6, angles), i);
      assert.notEqual(parseRoute(stops[i].href).page, 'home');
      const x = cx + point[0] * unit,
        y = cy + point[1] * unit;
      const half = compact ? [26, 23, 19, 31, 31, 36][i] : Math.max(37, w * 0.042);
      assert.ok(
        x > half + 6 && x < w - half - 6 && y > 25 && y < h - 96,
        `${w} × ${h} 的 ${stops[i].label} 应完整可见 (${x},${y})`
      );
      return { x, y, half };
    });
    for (const [i, pos] of positions.entries()) {
      for (const prev of positions.slice(0, i)) {
        assert.ok(Math.abs(prev.x - pos.x) > prev.half + pos.half || Math.abs(prev.y - pos.y) > 44);
      }
    }
    assert.equal(dialPoint(camera, 0, 0, angles).index, null);
    const { hub } = camera;
    assert.equal(dialPoint(camera, hub.x, hub.y - 6, angles).index, null, '松手落在抬高的星球上也应取消');
    assert.ok(2 * unit * rimRadius > w);
    if (!compact) {
      assert.ok(positions[5].x - positions[0].x > w * 0.64);
      assert.equal(stationAt(Math.PI / 2, angles), null, '裁掉的背面不能触发目录');
    }
  }
});
test('学生练习和标准输入在追踪、课程往返时共享，与课例及其它语言互不影响', () => {
  const sample = openDraft('c', example, 'sample'),
    work = openDraft('c', example, 'exercise');
  const href = traceURL('c', example, 'exercise');
  const route = parseRoute(href);
  assert.equal(route.page, 'trace');
  assert.equal(route.lesson, example.id);
  assert.equal(work.input, example.exercise.cases[0].input);
  editDraft(work, { code: 'int main(void) { return 0; }', input: '-317\n' });
  const active = openDraft(route.language, getLesson(route.language, route.lesson), traceSource(href));
  assert.equal(active.code, work.code);
  assert.equal(active.input, '-317\n');
  assert.equal(sample.code, example.code);
  assert.notEqual(openDraft('python', getLesson('python', 'functions'), 'sample'), active);
  assert.ok(!href.includes('317') && !href.includes('main'));
  const result = { frames: [], stdout: '', stderr: '', elapsed: 1 };
  active.result = result;
  active.frameIndex = 3;
  active.stepMode = 'detailed';
  editDraft(active, { code: active.code });
  assert.equal(active.result, result);
  editDraft(active, { code: '' });
  assert.equal(active.frameIndex, 0);
  assert.equal(active.result, undefined);
  assert.equal(openDraft('c', example, 'exercise').code, '');
  assert.equal(openDraft('c', example, 'exercise').stepMode, 'detailed');
});
test('改动交互课例参数不会覆盖已经手写的程序', () => {
  const draft = openDraft('c', example, 'sample');
  editDraft(draft, { code: '// 我的修改', input: '7' });
  controls.n = 6;
  controls.increment = true;
  const alternative = openDraft('c', example, 'sample');
  assert.match(alternative.code, /n = 6;/);
  assert.match(alternative.code, /value \+= 1;/);
  controls.n = 3;
  controls.increment = false;
  assert.equal(openDraft('c', example, 'sample').code, '// 我的修改');
  assert.equal(openDraft('c', example, 'sample').input, '7');
});
test('进入、返回、回拨、跨步跳转不会混淆；同一帧没有过渡', () => {
  const main = { id: 's0', name: 'main' },
    call = { id: 's1', name: 'f' };
  const a = { scopes: [main] },
    b = { scopes: [main, call] },
    c = { ...b, returnValue: 0 };
  assert.equal(transition(a, b, 1).kind, 'call');
  assert.equal(transition(c, a, 1).kind, 'return');
  assert.equal(transition(a, c, -1).kind, 'return');
  assert.equal(transition(a, c, -1).reverse, true);
  assert.equal(transition(c, a, 5).kind, 'jump');
  assert.equal(transition(a, a, 0).kind, 'still');
  assert.equal(transition(a, b, 1, true).kind, 'still');
});
