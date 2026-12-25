import { describe, expect, it } from 'vite-plus/test';
import {
  SheetChartKind,
  SheetChartMark,
  SheetChartQuote,
  SheetChartSeriesAxis,
  parseFormula,
  type SheetChart,
  type SheetChartSeries,
} from '../src/core';
import { chartXml } from '../src/xlsx/write/drawing-xml';

const TAG = /<\/?c:(\w+)[^>]*?(\/?)>/gu;

const values = (): SheetChartSeries['values'] => {
  const parsed = parseFormula('=S!$B$2:$B$4');

  return parsed.ok ? parsed.ast : undefined;
};

const seriesOf = (overrides: Partial<SheetChartSeries> = {}): SheetChartSeries => ({
  name: undefined,
  categories: undefined,
  values: values(),
  ...overrides,
});

const quoteOf = (quote: SheetChartQuote): SheetChartSeries => seriesOf({ quote });

const chartOf = (
  kind: SheetChartKind,
  series: readonly SheetChartSeries[],
  overrides: Partial<SheetChart> = {},
): SheetChart => ({
  kind,
  title: undefined,
  legend: false,
  stacking: 'none',
  gaps: 'break',
  hole: undefined,
  series,
  ...overrides,
});

const childrenOf = (xml: string, parent: string): string[] => {
  const start = xml.indexOf(`<c:${parent}>`);
  const inside = xml.slice(start + parent.length + 4, xml.indexOf(`</c:${parent}>`));
  const found: string[] = [];
  let depth = 0;

  for (const [tag, name = '', closed] of inside.matchAll(TAG)) {
    if (tag.startsWith('</')) {
      depth -= 1;
      continue;
    }
    if (depth === 0) {
      found.push(name);
    }

    depth += closed === '/' ? 0 : 1;
  }
  return start === -1 ? [] : found;
};

const CANDLES = [
  SheetChartQuote.Open,
  SheetChartQuote.High,
  SheetChartQuote.Low,
  SheetChartQuote.Close,
].map(quoteOf);

describe('charts in the package', () => {
  it('keeps the parts of a stock chart in the order of the schema', () => {
    const candles = chartXml(chartOf(SheetChartKind.Stock, CANDLES));
    const lines = chartXml(chartOf(SheetChartKind.Stock, CANDLES.slice(1)));

    expect(childrenOf(candles, 'stockChart')).toEqual([
      'ser',
      'ser',
      'ser',
      'ser',
      'hiLowLines',
      'upDownBars',
      'axId',
      'axId',
    ]);

    expect(childrenOf(lines, 'stockChart')).toEqual([
      'ser',
      'ser',
      'ser',
      'hiLowLines',
      'axId',
      'axId',
    ]);
  });

  it('writes lines when the prices of a stock chart are not complete', () => {
    const [open, high, low, close] = CANDLES;

    const broken = [
      [],
      [close],
      [open, high, low],
      [high, high, low, close],
      [high, low, { ...seriesOf({ quote: 'close' }), axis: SheetChartSeriesAxis.Secondary }],
    ].map((series) => series.flatMap((entry) => entry ?? []));

    for (const series of broken) {
      const xml = chartXml(chartOf(SheetChartKind.Stock, series));

      expect(xml).not.toContain('stockChart');
      expect(childrenOf(xml, 'lineChart')).toContain('grouping');
      expect(xml).not.toContain('noFill');
    }
  });

  it('writes the main scale when every series stands on the second one', () => {
    const second = seriesOf({ axis: SheetChartSeriesAxis.Secondary });
    const xml = chartXml(chartOf(SheetChartKind.Line, [second, second]));

    expect(childrenOf(xml, 'plotArea').filter((name) => name !== 'layout')).toEqual([
      'lineChart',
      'catAx',
      'valAx',
    ]);
  });

  it('forgets the roles of the prices once the chart is of another kind', () => {
    const xml = chartXml(chartOf(SheetChartKind.Column, CANDLES));

    expect(childrenOf(xml, 'barChart').filter((name) => name === 'ser')).toHaveLength(4);
    expect(childrenOf(xml, 'ser')).toEqual(['idx', 'order', 'val']);
  });

  it('keeps an average after the prices in its place', () => {
    const average = seriesOf({ name: 'Average', mark: SheetChartMark.Line });
    const xml = chartXml(chartOf(SheetChartKind.Stock, [...CANDLES.toReversed(), average]));

    expect(xml.slice(xml.indexOf('<c:lineChart>'))).toContain(
      '<c:idx val="4"/><c:order val="4"/><c:tx><c:v>Average</c:v></c:tx>',
    );
  });

  it('keeps the parts of radar and bubble charts in the order of the schema', () => {
    const radar = chartXml(chartOf(SheetChartKind.Radar, [seriesOf()]));

    const bubble = chartXml(
      chartOf(SheetChartKind.Bubble, [seriesOf({ sizes: values() })], {
        bubbles: { scale: 9, by: 'width' },
      }),
    );

    expect(childrenOf(radar, 'radarChart')).toEqual([
      'radarStyle',
      'varyColors',
      'ser',
      'axId',
      'axId',
    ]);

    expect(childrenOf(bubble, 'bubbleChart')).toEqual([
      'varyColors',
      'ser',
      'bubbleScale',
      'showNegBubbles',
      'sizeRepresents',
      'axId',
      'axId',
    ]);

    expect(childrenOf(bubble, 'ser')).toEqual([
      'idx',
      'order',
      'invertIfNegative',
      'yVal',
      'bubbleSize',
    ]);

    expect(bubble).toContain('<c:bubbleScale val="300"/>');
  });
});
