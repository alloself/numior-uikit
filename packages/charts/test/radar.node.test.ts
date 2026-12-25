import { describe, expect, it } from 'vite-plus/test';
import {
  anchorOf,
  hitAt,
  hitsOf,
  layoutChart,
  type ChartScene,
  type ChartSpec,
  type ScenePath,
} from '../src/core';

const SIZE = { width: 480, height: 320 };

const phones: ChartSpec = {
  kind: 'radar',
  categories: { kind: 'text', labels: ['Camera', 'Battery', 'Screen', 'Price'] },
  series: [
    { id: 'a', name: 'Alpha', values: [10, 8, 6, 4] },
    { id: 'b', name: 'Beta', values: [5, 10, 5, 10] },
  ],
};

const pathsOf = (scene: ChartScene, role: ScenePath['role']): string[] =>
  scene.paths.reduce<string[]>((found, path) => {
    if (path.role === role) {
      found.push(path.d);
    }
    return found;
  }, []);

const textsOf = (scene: ChartScene, role: string) =>
  scene.texts.filter((text) => text.role === role);

const centreOf = (scene: ChartScene) => ({
  x: scene.radial?.cx ?? 0,
  y: scene.radial?.cy ?? 0,
  radius: scene.radial?.radius ?? 0,
});

describe('radar layout', () => {
  it('puts the categories clockwise from the top and the values along their spokes', () => {
    const scene = layoutChart(phones, SIZE);
    const { x, y, radius } = centreOf(scene);
    const [camera, battery, screen, price] = scene.points;

    expect(scene.radial?.angles.map((angle) => angle / Math.PI)).toEqual([0, 0.5, 1, 1.5]);
    expect([camera?.x, camera?.y]).toEqual([x, y - radius]);
    expect([battery?.x, battery?.y]).toEqual([x + radius * 0.8, y]);
    expect(screen?.y).toBeCloseTo(y + radius * 0.6);
    expect(price?.x).toBeCloseTo(x - radius * 0.4);
  });

  it('closes the outline of every series and fills only the ones drawn as areas', () => {
    const [alpha, beta] = phones.series;

    const scene = layoutChart(
      {
        ...phones,
        series: [alpha, beta].flatMap((item) =>
          item === undefined ? [] : [{ ...item, mark: item.id === 'b' ? 'area' : 'line' }],
        ),
      },
      SIZE,
    );

    const outlines = pathsOf(scene, 'line');

    expect(outlines).toHaveLength(2);
    expect(outlines.every((path) => path.endsWith('Z'))).toBe(true);
    expect(pathsOf(scene, 'area')).toEqual([outlines[1]]);
  });

  it('starts the scale at zero and draws a ring for every tick', () => {
    const scene = layoutChart(
      { ...phones, series: [{ id: 'a', name: 'Alpha', values: [90, 95, 92, 98] }] },
      SIZE,
    );

    const ticks = textsOf(scene, 'value-tick').map((text) => text.text);

    expect(ticks[0]).toBe('0');
    expect(scene.radial?.rings).toHaveLength(ticks.length);
  });

  it('marks the zero ring of a scale with negative values', () => {
    const scene = layoutChart(
      { ...phones, series: [{ id: 'a', name: 'Alpha', values: [-10, 5, 10, -5] }] },
      SIZE,
    );

    const { x, y } = centreOf(scene);
    const [lowest] = scene.points;

    expect(scene.radial?.rings.filter((ring) => ring.role === 'baseline')).toHaveLength(1);
    expect([lowest?.x, lowest?.y]).toEqual([x, y]);
  });

  it('breaks the outline at a gap and joins the run across the top', () => {
    const gapped = { ...phones, series: [{ id: 'a', name: 'Alpha', values: [10, 8, null, 4] }] };

    const broken = layoutChart(gapped, SIZE);
    const connected = layoutChart({ ...gapped, gaps: 'connect' }, SIZE);

    expect(broken.points.map((point) => point.index)).toEqual([3, 0, 1]);
    expect(pathsOf(broken, 'line')).toHaveLength(1);
    expect(pathsOf(broken, 'line')[0]?.endsWith('Z')).toBe(false);
    expect(pathsOf(broken, 'gap')).toEqual([]);
    expect(pathsOf(connected, 'gap')).toHaveLength(1);
  });

  it('leads a filled shape through the centre at a gap unless gaps are connected', () => {
    const gapped: ChartSpec = {
      ...phones,
      series: [{ id: 'a', name: 'Alpha', values: [10, 8, null, 4], mark: 'area' }],
    };

    const scene = layoutChart(gapped, SIZE);
    const { x, y } = centreOf(scene);

    expect(pathsOf(scene, 'area')[0]).toContain(`L${String(x)},${String(y)}`);

    expect(pathsOf(layoutChart({ ...gapped, gaps: 'connect' }, SIZE), 'area')[0]).not.toContain(
      `L${String(x)},${String(y)}`,
    );
  });

  it('shows a lone value as a point', () => {
    const scene = layoutChart(
      { ...phones, series: [{ id: 'a', name: 'Alpha', values: [null, 8, null, null] }] },
      SIZE,
    );

    expect(scene.points.map(({ index, marker }) => [index, marker])).toEqual([[1, true]]);
    expect(scene.paths).toEqual([]);
  });

  it('keeps the names of the categories inside the chart', () => {
    const labels = ['North', 'A very long name of a region that does not fit', 'South', 'West'];

    const scene = layoutChart(
      { ...phones, categories: { kind: 'text', labels } },
      { width: 320, height: 240 },
      { measure: (text) => text.length * 7 },
    );

    const names = textsOf(scene, 'category-tick');

    expect(names.map((text) => text.anchor)).toEqual(['middle', 'start', 'middle', 'end']);
    expect(names.map((text) => text.baseline)).toEqual(['bottom', 'middle', 'top', 'middle']);
    expect(names[1]?.text.endsWith('…')).toBe(true);
    expect((names[1]?.x ?? 0) + (names[1]?.text.length ?? 0) * 7).toBeLessThanOrEqual(320);
    expect((names[3]?.x ?? 0) - (names[3]?.text.length ?? 0) * 7).toBeGreaterThanOrEqual(0);
    expect(names[0]?.y).toBeGreaterThanOrEqual(12);
    expect(names[2]?.y).toBeLessThanOrEqual(240 - 12);
  });

  it('thins the names and the spokes of many categories', () => {
    const count = 600;

    const scene = layoutChart(
      {
        kind: 'radar',
        categories: {
          kind: 'text',
          labels: Array.from({ length: count }, (_unused, index) => `C${String(index)}`),
        },
        series: [{ id: 'a', name: 'A', values: Array.from({ length: count }, () => 1) }],
      },
      SIZE,
    );

    expect(textsOf(scene, 'category-tick').length).toBeLessThan(70);
    expect(scene.points.some((point) => point.marker)).toBe(false);
  });

  it('finds the nearest spoke, walks the spokes and stands at the farthest value', () => {
    const scene = layoutChart(phones, SIZE);
    const { x, y, radius } = centreOf(scene);

    expect(hitAt(scene, { x: x - 4, y: y - radius / 2 })).toEqual({ index: 0, series: undefined });
    expect(hitAt(scene, { x: x - radius / 2, y: y + 4 })).toEqual({ index: 3, series: undefined });
    expect(hitAt(scene, { x: x + radius + 60, y })).toBeUndefined();
    expect(hitsOf(scene).map((hit) => hit.index)).toEqual([0, 1, 2, 3]);

    expect(anchorOf(scene, { index: 1, series: undefined })).toMatchObject({ x: x + radius, y });
  });

  it('lays out an empty chart and a chart without room', () => {
    const empty = layoutChart(
      { ...phones, categories: { kind: 'text', labels: [] }, series: [] },
      SIZE,
    );

    const tiny = layoutChart(phones, { width: 8, height: 8 });

    expect([empty.points, empty.paths, hitsOf(empty)]).toEqual([[], [], []]);
    expect(hitAt(empty, { x: 240, y: 160 })).toBeUndefined();
    expect(tiny.radial?.radius).toBe(1);
  });

  it('leaves out of a logarithmic web what a logarithm does not take', () => {
    const scene = layoutChart(
      {
        ...phones,
        valueAxis: { scale: 'log' },
        series: [{ id: 'a', name: 'A', values: [10, -5, 0, 100] }],
      },
      SIZE,
    );

    expect(scene.points.map((point) => point.index)).toEqual([3, 0]);
    expect(pathsOf(scene, 'line').join('')).not.toContain('NaN');
  });

  it('stops at the bounds set by hand and hides the rings on request', () => {
    const scene = layoutChart({ ...phones, valueAxis: { min: 5, max: 8, gridlines: false } }, SIZE);

    const { x, y, radius } = centreOf(scene);
    const reaches = scene.points.slice(0, 4).map((point) => Math.hypot(point.x - x, point.y - y));

    expect(reaches[0]).toBeCloseTo(radius, 1);
    expect(reaches[1]).toBeCloseTo(radius, 1);
    expect(reaches[3]).toBeCloseTo(0, 1);
    expect(scene.radial?.rings).toHaveLength(1);
  });

  it('keeps the names around the web apart and every spoke under its name', () => {
    const spec: ChartSpec = {
      kind: 'radar',
      categories: {
        kind: 'text',
        labels: Array.from({ length: 36 }, (_unused, index) => `Category ${String(index)}`),
      },
      series: [{ id: 'a', name: 'A', values: Array.from({ length: 36 }, () => 1) }],
    };

    const scene = layoutChart(spec, SIZE);
    const names = textsOf(scene, 'category-tick');

    const clashes = names.filter((name, index) => {
      const next = names[(index + 1) % names.length];
      const width = Math.max(name.text.length, next?.text.length ?? 0) * 7;

      return (
        Math.abs(name.y - (next?.y ?? 0)) < 10 &&
        name.anchor === next?.anchor &&
        Math.abs(name.x - next.x) < width
      );
    });

    expect(names.length).toBeGreaterThan(6);
    expect(clashes).toEqual([]);
    expect(scene.radial?.rings[0]?.d.split('M')).toHaveLength(names.length + 1);
  });

  it('keeps one step for the names and the spokes of thousands of categories', () => {
    const labels = Array.from({ length: 4096 }, (_unused, index) => `C${String(index)}`);

    const scene = layoutChart(
      {
        kind: 'radar',
        categories: { kind: 'text', labels },
        series: [{ id: 'a', name: 'A', values: labels.map(() => 1) }],
      },
      SIZE,
    );

    expect(scene.radial?.rings[0]?.d.split('M')).toHaveLength(
      textsOf(scene, 'category-tick').length + 1,
    );
  });

  it('takes fewer steps of the scale when long names leave a small web', () => {
    const spec: ChartSpec = {
      ...phones,
      categories: {
        kind: 'text',
        labels: ['Top', 'A rather long name', 'Bottom', 'Another long name'],
      },
    };

    const scene = layoutChart(spec, { width: 300, height: 300 });
    const steps = textsOf(scene, 'value-tick').map((text) => text.y);

    steps.slice(1).forEach((y, index) => {
      expect((steps[index] ?? 0) - y).toBeGreaterThanOrEqual(12);
    });
  });
});
