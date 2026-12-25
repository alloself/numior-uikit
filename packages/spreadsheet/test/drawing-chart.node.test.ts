import { describe, expect, it } from 'vite-plus/test';
import {
  ChartCategoriesKind,
  ChartKind,
  ChartMark,
  ChartSeriesAxis,
  type ChartSpec,
} from '@numior/charts';
import {
  EN_LOCALE,
  SheetChartBubbleMeasure,
  SheetChartGaps,
  SheetChartKind,
  SheetChartQuote,
  SheetChartSeriesAxis,
  SheetChartStacking,
  createWorkbook,
  numberValue,
  parseFormula,
  textValue,
  type FormulaNode,
  type SheetChart,
} from '../src/core';
import { chartSpecOf } from '../src/sheet/drawings/drawing-chart';

type Columns = Readonly<Record<string, readonly (number | string | undefined)[]>>;

const COLUMN_LETTERS = 'ABCDEFGH';

const areaOf = (text: string): FormulaNode => {
  const parsed = parseFormula(text);

  if (!parsed.ok) {
    throw new Error(`not a reference: ${text}`);
  }
  return parsed.ast;
};

const chartOf = (
  kind: SheetChartKind,
  areas: readonly (readonly [string, string])[],
): SheetChart => ({
  kind,
  title: undefined,
  legend: true,
  stacking: SheetChartStacking.None,
  gaps: SheetChartGaps.Break,
  hole: undefined,
  series: areas.map(([categories, values]) => ({
    name: undefined,
    categories: areaOf(categories),
    values: areaOf(values),
  })),
});

const specOf = (columns: Columns, chart: SheetChart): ChartSpec => {
  const book = createWorkbook();
  const sheet = book.addSheet('Data');

  Object.entries(columns).forEach(([letter, cells]) => {
    cells.forEach((value, row) => {
      if (value === undefined) {
        return;
      }

      sheet.cells.set(
        row,
        COLUMN_LETTERS.indexOf(letter),
        typeof value === 'number' ? numberValue(value) : textValue(value),
      );
    });
  });

  return chartSpecOf(chart, {
    book,
    sheet,
    locale: EN_LOCALE,
    seriesName: (index) => `Series ${String(index)}`,
  });
};

const valuesOf = (spec: ChartSpec): (readonly (number | null)[])[] =>
  spec.series.map((series) => series.values);

describe('the picture of a sheet chart', () => {
  it('places every series of a scatter chart by its own x', () => {
    const spec = specOf(
      { A: [1, 2, 3], B: [10, 20, 30], C: [2, 5], D: [40, 50] },
      chartOf(SheetChartKind.Scatter, [
        ['A1:A3', 'B1:B3'],
        ['C1:C2', 'D1:D2'],
      ]),
    );

    expect(spec.kind).toBe(ChartKind.Scatter);
    expect(spec.categories).toEqual({ kind: ChartCategoriesKind.Number, values: [] });

    expect(spec.series.map((series) => series.x)).toEqual([
      [1, 2, 3],
      [2, 5],
    ]);

    expect(valuesOf(spec)).toEqual([
      [10, 20, 30],
      [40, 50],
    ]);
  });

  it('shares the x of a scatter chart when all its series take the same cells', () => {
    const spec = specOf(
      { A: [4, 4, undefined], B: [10, 20, 30], C: [1, 2, 3] },
      chartOf(SheetChartKind.Scatter, [
        ['A1:A3', 'B1:B3'],
        ['A1:A3', 'C1:C3'],
      ]),
    );

    expect(spec.categories).toEqual({ kind: ChartCategoriesKind.Number, values: [4, 4, 3] });
    expect(spec.series.map((series) => series.x)).toEqual([undefined, undefined]);
  });

  it('numbers the points of a scatter series that has text among its x', () => {
    const spec = specOf(
      { A: [5, 'two', 7], B: [10, 20, 30] },
      chartOf(SheetChartKind.Scatter, [['A1:A3', 'B1:B3']]),
    );

    expect(spec.categories).toEqual({ kind: ChartCategoriesKind.Number, values: [1, 2, 3] });
    expect(valuesOf(spec)).toEqual([[10, 20, 30]]);
  });

  it('takes the size of every bubble from its cell and draws equal ones without sizes', () => {
    const chart = chartOf(SheetChartKind.Bubble, [
      ['A1:A2', 'B1:B2'],
      ['A1:A2', 'C1:C2'],
    ]);

    const spec = specOf(
      { A: [1, 2], B: [10, 20], C: [30, 40], D: [5, 'none'] },
      {
        ...chart,
        bubbles: { scale: 0.5, by: SheetChartBubbleMeasure.Width },
        series: chart.series.map((series, index) =>
          index === 0 ? { ...series, sizes: areaOf('D1:D2') } : series,
        ),
      },
    );

    expect(spec.kind).toBe(ChartKind.Bubble);
    expect(spec.bubbles).toEqual({ scale: 0.5, by: 'width' });

    expect(spec.series.map((series) => series.sizes)).toEqual([
      [5, null],
      [1, 1],
    ]);
  });

  it('passes the role of every price series to a stock chart', () => {
    const chart = chartOf(SheetChartKind.Stock, [
      ['A1:A2', 'B1:B2'],
      ['A1:A2', 'C1:C2'],
      ['A1:A2', 'D1:D2'],
    ]);

    const roles = [SheetChartQuote.High, SheetChartQuote.Low, SheetChartQuote.Close];

    const spec = specOf(
      { A: ['Mon', 'Tue'], B: [12, 14], C: [8, 9], D: [10, 13] },
      {
        ...chart,
        series: chart.series.map((series, index) => ({ ...series, quote: roles[index] })),
      },
    );

    expect(spec.kind).toBe(ChartKind.Stock);
    expect(spec.series.map((series) => series.quote)).toEqual(['high', 'low', 'close']);
  });

  it('takes the labels of the other charts from the first series', () => {
    const spec = specOf(
      { A: ['Jan', 'Feb'], B: [10, 20], C: ['x', 'y'], D: [30, 40] },
      chartOf(SheetChartKind.Column, [
        ['A1:A2', 'B1:B2'],
        ['C1:C2', 'D1:D2'],
      ]),
    );

    expect(spec.categories).toEqual({ kind: ChartCategoriesKind.Text, labels: ['Jan', 'Feb'] });

    expect(valuesOf(spec)).toEqual([
      [10, 20],
      [30, 40],
    ]);
  });

  it('takes the labels from the main scale when the first series stands on the second one', () => {
    const chart = chartOf(SheetChartKind.Column, [
      ['C1:C2', 'D1:D2'],
      ['A1:A2', 'B1:B2'],
    ]);

    const spec = specOf(
      { A: ['Jan', 'Feb'], B: [10, 20], C: ['x', 'y'], D: [30, 40] },
      {
        ...chart,
        series: chart.series.map((series, index) =>
          index === 0 ? { ...series, axis: SheetChartSeriesAxis.Secondary } : series,
        ),
      },
    );

    expect(spec.categories).toEqual({ kind: ChartCategoriesKind.Text, labels: ['Jan', 'Feb'] });
  });

  it('passes the look and the scale of every series to the chart', () => {
    const plain = chartOf(SheetChartKind.Column, [
      ['A1:A3', 'B1:B3'],
      ['A1:A3', 'C1:C3'],
    ]);

    const [sales, margin] = plain.series;

    if (sales === undefined || margin === undefined) {
      throw new Error('the chart has two series');
    }

    const spec = specOf(
      { A: ['a', 'b', 'c'], B: [10, 20, 30], C: [0.1, 0.2, 0.3] },
      { ...plain, series: [sales, { ...margin, mark: 'line', axis: 'secondary' }] },
    );

    expect(spec.series.map(({ mark, axis }) => [mark, axis])).toEqual([
      [undefined, undefined],
      [ChartMark.Line, ChartSeriesAxis.Secondary],
    ]);
  });
});
