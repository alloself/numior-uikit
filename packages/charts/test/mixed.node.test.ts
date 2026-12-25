import { countBy, groupBy, minBy } from 'lodash-es';
import { describe, expect, it } from 'vite-plus/test';
import {
  layoutChart,
  type ChartScene,
  type ChartSpec,
  type SceneBar,
  type SceneLine,
  type SceneText,
} from '../src/core';

const SIZE = { width: 480, height: 300 };

const shop: ChartSpec = {
  kind: 'column',
  categories: { kind: 'text', labels: ['Jan', 'Feb', 'Mar'] },
  series: [
    { id: 'site', name: 'Site', values: [100, 200, 300] },
    { id: 'margin', name: 'Margin', values: [0.1, 0.2, 0.4], mark: 'line', axis: 'secondary' },
    { id: 'shops', name: 'Shops', values: [50, 80, 90] },
  ],
};

const ticksOf = (scene: ChartScene, anchor: SceneText['anchor']): string[] =>
  scene.texts.reduce<string[]>((found, text) => {
    if (text.role === 'value-tick' && text.anchor === anchor) {
      found.push(text.text);
    }
    return found;
  }, []);

const seriesOf = (marks: readonly { readonly series: number }[]): number[] => [
  ...new Set(marks.map((mark) => mark.series)),
];

const linesOf = (scene: ChartScene, role: SceneLine['role']): number =>
  countBy(scene.lines, (line) => line.role)[role] ?? 0;

const topsOf = (scene: ChartScene): (number | undefined)[] =>
  Object.values(groupBy(scene.bars, (bar) => bar.index)).map(
    (bars) => minBy(bars, (bar) => bar.y)?.y,
  );

const barAt = ({ bars }: ChartScene, index: number): SceneBar => {
  const bar = bars[index];

  if (bar === undefined) {
    throw new Error(`the scene has no column ${index}`);
  }
  return bar;
};

describe('a chart with columns and lines', () => {
  it('keeps the number and the color of every series whatever mark it has', () => {
    const scene = layoutChart(shop, SIZE);

    expect(seriesOf(scene.bars)).toEqual([0, 2]);
    expect(seriesOf(scene.points)).toEqual([1]);
    expect(scene.slots).toEqual([1, 2, 3]);
    expect(scene.bars.map((bar) => bar.slot)).toEqual([1, 3, 1, 3, 1, 3]);
    expect(scene.points.map((point) => point.slot)).toEqual([2, 2, 2]);
  });

  it('puts the points of a line over the middle of the columns', () => {
    const scene = layoutChart(shop, SIZE);

    const middles = [0, 1, 2].map((index) => {
      const bars = scene.bars.filter((bar) => bar.index === index);
      const last = bars.at(-1);

      return ((bars[0]?.x ?? 0) + (last?.x ?? 0) + (last?.width ?? 0)) / 2;
    });

    expect(scene.points.map((point) => point.x)).toEqual(
      middles.map((middle) => expect.closeTo(middle, 6)),
    );

    expect(scene.axis?.positions).toEqual(scene.points.map((point) => point.x));
  });

  it('gives the second side its own scale, ticks and title without grid lines', () => {
    const plain = layoutChart(shop, SIZE);

    const titled = layoutChart(
      { ...shop, valueAxis: { title: 'Sales' }, secondaryAxis: { title: 'Share' } },
      SIZE,
    );

    expect(ticksOf(plain, 'end')).toEqual(['0', '100', '200', '300']);
    expect(ticksOf(plain, 'start')).toEqual(['0', '0.1', '0.2', '0.3', '0.4']);
    expect(linesOf(plain, 'grid')).toBe(3);
    expect(plain.plot.x + plain.plot.width).toBeLessThan(SIZE.width - 20);

    expect(
      titled.texts.reduce<[string, number | undefined][]>((found, text) => {
        if (text.role === 'value-title') {
          found.push([text.text, text.rotate]);
        }
        return found;
      }, []),
    ).toEqual([
      ['Sales', -90],
      ['Share', 90],
    ]);
  });

  it('draws the grid of the second side when it is asked for', () => {
    const scene = layoutChart({ ...shop, secondaryAxis: { gridlines: true } }, SIZE);

    expect(linesOf(scene, 'grid')).toBe(linesOf(layoutChart(shop, SIZE), 'grid') + 3);
  });

  it('draws the zero line of the second side only for the marks that stand on it', () => {
    const columns = { id: 'a', name: 'A', values: [100, -100, 50] };
    const change = { id: 'b', name: 'B', values: [4, -1, 3], axis: 'secondary' } as const;

    expect(linesOf(layoutChart(shop, SIZE), 'baseline')).toBe(1);

    const lined = layoutChart({ ...shop, series: [columns, { ...change, mark: 'line' }] }, SIZE);

    const standing = layoutChart({ ...shop, series: [columns, change] }, SIZE);

    expect([lined, standing].map((scene) => linesOf(scene, 'baseline'))).toEqual([1, 2]);
  });

  it('keeps the zero line of the second side where it meets a grid line of the first one', () => {
    const scene = layoutChart(
      {
        ...shop,
        series: [
          { id: 'a', name: 'A', values: [100, 200, 300] },
          { id: 'b', name: 'B', values: [-1, 1, 2], axis: 'secondary' },
        ],
      },
      SIZE,
    );

    const zeros = scene.lines.reduce<number[]>((found, line) => {
      if (line.role === 'baseline') {
        found.push(Math.round(line.y1));
      }
      return found;
    }, []);

    const ground = scene.bars.find((bar) => bar.series === 1 && bar.index === 1);

    expect(zeros).toHaveLength(2);
    expect(zeros).toContain(Math.round((ground?.y ?? 0) + (ground?.height ?? 0)));
  });

  it('takes away ticks until the labels of both sides fit the height', () => {
    const scene = layoutChart(
      {
        ...shop,
        categoryAxis: { title: 'Month' },
        series: [
          { id: 'a', name: 'A', values: [1, 2, 3] },
          { id: 'b', name: 'B', values: [20, 60, 100], axis: 'secondary' },
        ],
      },
      { width: 480, height: 110 },
    );

    const heights = scene.texts.reduce<number[]>((found, text) => {
      if (text.role === 'value-tick' && text.anchor === 'start') {
        found.push(text.y);
      }
      return found;
    }, []);

    expect((heights[0] ?? 0) - (heights[1] ?? 0)).toBeGreaterThan(12);
  });

  it('reads a line on a percent scale as a share', () => {
    const share = { id: 'plan', name: 'Plan', values: [0.5, 0.6, 0.7], mark: 'line' } as const;
    const columns = { id: 'a', name: 'A', values: [60, 40, 50] };
    const rest = { id: 'b', name: 'B', values: [40, 60, 50] };

    const scene = layoutChart(
      { ...shop, stacking: 'percent', series: [columns, rest, share] },
      SIZE,
    );

    expect(ticksOf(scene, 'end').at(-1)).toBe('100%');
    expect(scene.points[0]?.y).toBeCloseTo(scene.plot.y + scene.plot.height / 2);
  });

  it('measures the second side with its own logarithmic scale', () => {
    const wide = {
      id: 'b',
      name: 'B',
      values: [1, 100, 10_000],
      mark: 'line',
      axis: 'secondary',
    } as const;

    const scene = layoutChart(
      {
        ...shop,
        series: [{ id: 'a', name: 'A', values: [1, 2, 3] }, wide],
        secondaryAxis: { scale: 'log' },
      },
      SIZE,
    );

    const [low, middle, high] = scene.points.map((point) => point.y);

    expect((low ?? 0) - (middle ?? 0)).toBeCloseTo((middle ?? 0) - (high ?? 0));
    expect(ticksOf(scene, 'end')).toEqual(['0', '1', '2', '3']);
  });

  it('keeps the point of a line over a column whose date is missing', () => {
    const scene = layoutChart(
      { ...shop, categories: { kind: 'time', values: [0, Number.NaN, 86_400_000] } },
      SIZE,
    );

    expect(scene.points).toHaveLength(3);
    expect(scene.bars).toHaveLength(6);
  });

  it('keeps the columns in the order of the series when the first one is on the second side', () => {
    const scene = layoutChart(
      {
        ...shop,
        series: [
          { id: 'a', name: 'A', values: [1, 2, 3], axis: 'secondary' },
          { id: 'b', name: 'B', values: [100, 200, 300] },
        ],
      },
      SIZE,
    );

    expect(scene.bars.slice(0, 2).map((bar) => bar.series)).toEqual([0, 1]);
    expect(scene.bars[0]?.x).toBeLessThan(scene.bars[1]?.x ?? 0);
  });

  it('clips the marks when only the second side has bounds', () => {
    expect(layoutChart(shop, SIZE).clip).toBeUndefined();
    expect(layoutChart({ ...shop, secondaryAxis: { max: 0.3 } }, SIZE).clip).toBeDefined();
  });

  it('swaps the sides in a right-to-left layout', () => {
    const scene = layoutChart(shop, SIZE, { rtl: true });

    expect(ticksOf(scene, 'start')).toEqual(['0', '100', '200', '300']);
    expect(ticksOf(scene, 'end')).toEqual(['0', '0.1', '0.2', '0.3', '0.4']);
  });

  it('leaves only the second side when nothing is measured on the first one', () => {
    const [, margin] = shop.series;
    const scene = layoutChart({ ...shop, series: margin === undefined ? [] : [margin] }, SIZE);

    expect(ticksOf(scene, 'end')).toEqual([]);
    expect(ticksOf(scene, 'start')).toHaveLength(5);
    expect(linesOf(scene, 'grid')).toBe(4);
  });

  it('stacks the columns and leaves the line with its own values', () => {
    const line = { id: 'plan', name: 'Plan', values: [120, 260, 380], mark: 'line' } as const;
    const [site, , shops] = shop.series;

    const scene = layoutChart(
      {
        ...shop,
        stacking: 'stacked',
        series: [site, line, shops].filter((series) => series !== undefined),
      },
      SIZE,
    );

    const tops = topsOf(scene);

    expect(ticksOf(scene, 'end').at(-1)).toBe('400');
    expect((scene.points[2]?.y ?? 0) - (tops[2] ?? 0)).toBeGreaterThan(0);
    expect((scene.points[0]?.y ?? 0) - (tops[0] ?? 0)).toBeGreaterThan(0);
  });

  it('puts the columns of both sides next to each other', () => {
    const scene = layoutChart(
      {
        ...shop,
        series: [
          { id: 'a', name: 'A', values: [100, 200, 300] },
          { id: 'b', name: 'B', values: [1, 2, 3], axis: 'secondary' },
        ],
      },
      SIZE,
    );

    const first = barAt(scene, 0);
    const second = barAt(scene, 1);

    expect(first.x + first.width).toBeLessThan(second.x);
    expect(first.height).toBeCloseTo(second.height);
  });

  it('ignores marks and sides in bars and scatter charts', () => {
    const bars = layoutChart({ ...shop, kind: 'bar' }, SIZE);

    const dots = layoutChart(
      { ...shop, kind: 'scatter', categories: { kind: 'number', values: [1, 2, 3] } },
      SIZE,
    );

    expect([
      seriesOf(bars.bars).toSorted((left, right) => left - right),
      bars.points.length,
    ]).toEqual([[0, 1, 2], 0]);

    expect([dots.bars.length, seriesOf(dots.points)]).toEqual([0, [0, 1, 2]]);
  });
});
