import { describe, expect, it } from 'vite-plus/test';
import { anchorOf, hitAt, layoutChart, type ChartScene, type ChartSpec } from '../src/core';

const SIZE = { width: 480, height: 320 };

const shares: ChartSpec = {
  kind: 'stock',
  categories: { kind: 'text', labels: ['Mon', 'Tue', 'Wed'] },
  series: [
    { id: 'open', name: 'Open', quote: 'open', values: [100, 104, 101] },
    { id: 'high', name: 'High', quote: 'high', values: [106, 107, 103] },
    { id: 'low', name: 'Low', quote: 'low', values: [98, 99, 97] },
    { id: 'close', name: 'Close', quote: 'close', values: [104, 101, 101] },
  ],
};

const volume = { id: 'volume', name: 'Volume', mark: 'column', values: [500, 900, 300] } as const;

const verticalsOf = (path: string): number[] =>
  [...path.matchAll(/[MV](?:[\d.]+,)?([\d.]+)/g)].map((match) => Number(match[1]));

const spanOf = (path: string): number => {
  const verticals = verticalsOf(path);

  return (
    verticals.reduce((most, y) => Math.max(most, y)) -
    verticals.reduce((least, y) => Math.min(least, y))
  );
};

const valueTicksOf = (scene: ChartScene): string[] =>
  scene.texts.reduce<string[]>((ticks, text) => {
    if (text.role === 'value-tick') {
      ticks.push(text.text);
    }
    return ticks;
  }, []);

const candleOf = (scene: ChartScene, place: number): ChartScene['candles'][number] => {
  const candle = scene.candles[place];

  if (candle === undefined) {
    throw new Error(`there is no candle ${String(place)}`);
  }
  return candle;
};

describe('stock layout', () => {
  it('draws a candle per category and fills the ones that close lower', () => {
    const scene = layoutChart(shares, SIZE);

    expect(scene.candles.map((candle) => [candle.index, candle.falling])).toEqual([
      [0, false],
      [1, true],
      [2, false],
    ]);

    expect(scene.candles.map((candle) => candle.path.includes('Z'))).toEqual([true, true, true]);
    expect([scene.bars, scene.paths, scene.points]).toEqual([[], [], []]);
  });

  it('starts the scale at the prices and keeps the candles in proportion', () => {
    const scene = layoutChart(shares, SIZE);
    const [first, second] = [candleOf(scene, 0), candleOf(scene, 1)];

    expect(valueTicksOf(scene)).not.toContain('0');
    expect(spanOf(first.path) / spanOf(second.path)).toBeCloseTo(1, 1);
  });

  it('marks the close at the end side of the line when there is no open', () => {
    const closes = { ...shares, series: shares.series.slice(1) };
    const candle = candleOf(layoutChart(closes, SIZE), 0);
    const mirrored = candleOf(layoutChart(closes, { ...SIZE }, { rtl: true }), 0);

    expect(candle.path.endsWith(`H${String(candle.x + candle.half)}`)).toBe(true);
    expect(mirrored.path.endsWith(`H${String(mirrored.x - mirrored.half)}`)).toBe(true);
  });

  it('skips a day without quotes and draws what a partial day has', () => {
    const scene = layoutChart(
      {
        ...shares,
        series: [
          { id: 'high', name: 'High', quote: 'high', values: [null, 107, 103] },
          { id: 'low', name: 'Low', quote: 'low', values: [null, 99, 97] },
          { id: 'close', name: 'Close', quote: 'close', values: [null, null, 101] },
        ],
      },
      SIZE,
    );

    expect(scene.candles.map((candle) => candle.index)).toEqual([1, 2]);
    expect(scene.candles[0]?.path).not.toContain('H');
  });

  it('stands the volume on its own scale beside the prices', () => {
    const scene = layoutChart(
      {
        ...shares,
        series: [volume, ...shares.series.map((item) => ({ ...item, axis: 'secondary' as const }))],
      },
      SIZE,
    );

    const [bar] = scene.bars;

    expect(scene.bars).toHaveLength(3);
    expect(scene.slots).toEqual([1, 2, 2, 2, 2]);
    expect((bar?.x ?? 0) + (bar?.width ?? 0) / 2).toBeCloseTo(scene.candles[0]?.x ?? 0, -1);
    expect(valueTicksOf(scene)).toContain('0');
  });

  it('spaces the days evenly even when the dates leave gaps', () => {
    const DAY = 86_400_000;

    const scene = layoutChart(
      { ...shares, categories: { kind: 'time', values: [0, DAY, DAY * 4] } },
      SIZE,
    );

    const [first, second, third] = scene.candles.map((candle) => candle.x);

    expect((third ?? 0) - (second ?? 0)).toBeCloseTo((second ?? 0) - (first ?? 0), -1);
  });

  it('finds the day under the pointer and keeps the tooltip off its candle', () => {
    const scene = layoutChart(shares, SIZE);
    const [, second] = scene.candles;

    expect(hitAt(scene, { x: second?.x ?? 0, y: 100 })).toEqual({ index: 1, series: undefined });
    expect(anchorOf(scene, { index: 1, series: undefined }).reach).toBe(second?.half);
  });
});
