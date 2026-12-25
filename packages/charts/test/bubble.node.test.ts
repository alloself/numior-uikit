import { describe, expect, it } from 'vite-plus/test';
import { anchorOf, hitAt, hitsOf, layoutChart, type ChartScene, type ChartSpec } from '../src/core';

interface Bubble {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

const SIZE = { width: 480, height: 320 };

const shops: ChartSpec = {
  kind: 'bubble',
  categories: { kind: 'number', values: [10, 20, 40] },
  series: [{ id: 'shops', name: 'Shops', values: [5, 8, 6], sizes: [100, 25, 400] }],
};

const radiiOf = (scene: ChartScene): number[] => scene.points.map((point) => point.radius ?? 0);

const bubbleOf = (scene: ChartScene, place: number): Bubble => {
  const point = scene.points[place];

  if (point?.radius === undefined) {
    throw new Error(`there is no bubble ${String(place)}`);
  }
  return { x: point.x, y: point.y, radius: point.radius };
};

const ticksOf = (scene: ChartScene, role: string): string[] =>
  scene.texts.reduce<string[]>((found, text) => {
    if (text.role === role) {
      found.push(text.text);
    }
    return found;
  }, []);

describe('bubble layout', () => {
  it('makes the area of a bubble follow its size and the largest one a quarter of the plot', () => {
    const scene = layoutChart(shops, SIZE);
    const [middle = 0, small = 0, large = 0] = radiiOf(scene);

    expect(large).toBeCloseTo(Math.min(scene.plot.width, scene.plot.height) / 8);
    expect(middle / large).toBeCloseTo(0.5);
    expect(small / large).toBeCloseTo(0.25);
  });

  it('lets the width follow the size and scales every bubble', () => {
    const [middle = 0, small = 0, large = 0] = radiiOf(
      layoutChart({ ...shops, bubbles: { by: 'width' } }, SIZE),
    );

    const halved = radiiOf(layoutChart({ ...shops, bubbles: { scale: 0.5 } }, SIZE));

    expect([middle / large, small / large]).toEqual([0.25, 0.0625]);
    expect(halved[2]).toBeCloseTo(large / 2);
  });

  it('leaves room on the scales for the bubbles without crossing zero', () => {
    const scene = layoutChart(shops, SIZE);

    expect(ticksOf(scene, 'value-tick')[0]).not.toContain('-');
    expect(ticksOf(scene, 'category-tick')[0]).toBe('0');

    for (const { x, y, radius = 0 } of scene.points) {
      expect(x + radius).toBeLessThanOrEqual(scene.plot.x + scene.plot.width);
      expect(y - radius).toBeGreaterThanOrEqual(scene.plot.y);
      expect(y + radius).toBeLessThanOrEqual(scene.plot.y + scene.plot.height);
    }
  });

  it('draws no bubble without a positive size and keeps a tiny one visible', () => {
    const scene = layoutChart(
      {
        ...shops,
        categories: { kind: 'number', values: [1, 2, 3, 4] },
        series: [{ id: 'a', name: 'A', values: [1, 2, 3, 4], sizes: [null, -5, 1, 1_000_000] }],
      },
      SIZE,
    );

    expect(scene.points.map((point) => point.index)).toEqual([2, 3]);
    expect(scene.points[0]?.radius).toBe(2);
    expect(layoutChart({ ...shops, series: [] }, SIZE).points).toEqual([]);
  });

  it('places every series by its own x and shares one measure of size', () => {
    const scene = layoutChart(
      {
        ...shops,
        categories: { kind: 'number', values: [] },
        series: [
          { id: 'a', name: 'A', x: [1], values: [1], sizes: [100] },
          { id: 'b', name: 'B', x: [3], values: [2], sizes: [25] },
        ],
      },
      SIZE,
    );

    const first = bubbleOf(scene, 0);
    const second = bubbleOf(scene, 1);

    expect(first.x).toBeLessThan(second.x);
    expect(second.radius / first.radius).toBeCloseTo(0.5);
  });

  it('finds the smaller of two bubbles under the pointer and stands at its edge', () => {
    const scene = layoutChart(
      {
        ...shops,
        categories: { kind: 'number', values: [10, 10, 40] },
        series: [{ id: 'a', name: 'A', values: [5, 5, 6], sizes: [400, 25, 1] }],
      },
      SIZE,
    );

    const { x, y, radius } = bubbleOf(scene, 0);

    expect(hitAt(scene, { x, y })).toEqual({ index: 1, series: 0 });
    expect(hitAt(scene, { x: x + radius - 2, y })).toEqual({ index: 0, series: 0 });
    expect(anchorOf(scene, { index: 1, series: 0 }).reach).toBe(bubbleOf(scene, 1).radius);
  });

  it('finds the later of two equal bubbles over their overlap by the nearest centre', () => {
    const scene = layoutChart(
      {
        ...shops,
        categories: { kind: 'number', values: [10, 11, 40] },
        series: [{ id: 'a', name: 'A', values: [5, 5, 6], sizes: [1, 1, 1] }],
      },
      SIZE,
    );

    const { x, y } = bubbleOf(scene, 0);
    const second = bubbleOf(scene, 1);
    const indexAt = (at: number) => hitAt(scene, { x: at, y })?.index;

    expect([indexAt(x), indexAt(second.x), indexAt((x + second.x) / 2)]).toEqual([0, 1, 1]);
  });

  it('leaves the bubbles past a bounded scale out of the pointer and the arrows', () => {
    const scene = layoutChart(
      {
        ...shops,
        valueAxis: { max: 7 },
        series: [{ id: 'a', name: 'A', values: [5, 8, 6], sizes: [1, 1, 1] }],
      },
      SIZE,
    );

    const hidden = scene.points[1];

    expect(hitAt(scene, { x: hidden?.x ?? 0, y: scene.plot.y + 1 })).toBeUndefined();
    expect(hitsOf(scene).map((hit) => hit.index)).toEqual([0, 2]);
  });

  it('gives one moment a day around it and never reaches back to 1970', () => {
    const noon = Date.UTC(2026, 0, 1, 12);

    const spec: ChartSpec = {
      ...shops,
      categories: { kind: 'time', values: [noon] },
      series: [{ id: 'a', name: 'A', values: [5], sizes: [1] }],
    };

    const scene = layoutChart(spec, SIZE, { timeZone: 'UTC' });
    const labels = ticksOf(scene, 'category-tick');

    expect(scene.points[0]?.x).toBeCloseTo(scene.plot.x + scene.plot.width / 2, 0);
    expect(labels.length).toBeGreaterThan(1);
    expect(labels.filter((label) => /19|20\d\d/u.test(label))).toEqual([]);
  });

  it('keeps the bubbles over named categories inside the plot', () => {
    const labels = Array.from({ length: 20 }, (_unused, index) => `Shop ${String(index)}`);

    const scene = layoutChart(
      {
        kind: 'bubble',
        categories: { kind: 'text', labels },
        series: [{ id: 'a', name: 'A', values: labels.map(() => 5), sizes: labels.map(() => 1) }],
      },
      SIZE,
    );

    for (const { x, radius = 0 } of scene.points) {
      expect(x - radius).toBeGreaterThanOrEqual(scene.plot.x - 2);
      expect(x + radius).toBeLessThanOrEqual(scene.plot.x + scene.plot.width + 2);
    }
  });

  it('adds no room to a logarithmic scale and keeps the bounds set by hand', () => {
    const logged = layoutChart(
      {
        ...shops,
        valueAxis: { scale: 'log' },
        series: [{ id: 'a', name: 'A', values: [1, 10, 100], sizes: [1, 1, 1] }],
      },
      SIZE,
    );

    const bounded = layoutChart({ ...shops, valueAxis: { min: 4, max: 10 } }, SIZE);

    expect(ticksOf(logged, 'value-tick')).toEqual(['1', '10', '100']);
    expect(ticksOf(bounded, 'value-tick').at(0)).toBe('4');
    expect(ticksOf(bounded, 'value-tick').at(-1)).toBe('10');
  });
});
