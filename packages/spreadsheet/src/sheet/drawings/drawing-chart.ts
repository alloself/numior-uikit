import { isEqual } from 'lodash-es';
import {
  ChartBubbleMeasure,
  ChartCategoriesKind,
  ChartGaps,
  ChartKind,
  ChartMark,
  ChartQuote,
  ChartSeriesAxis,
  ChartStacking,
  type ChartCategories,
  type ChartSeries,
  type ChartSpec,
  type ChartValue,
} from '@numior/charts';
import {
  CellValueKind,
  FormulaReferenceKind,
  SheetChartBubbleMeasure,
  SheetChartGaps,
  SheetChartKind,
  SheetChartMark,
  SheetChartQuote,
  SheetChartSeriesAxis,
  SheetChartStacking,
  type CellRange,
  type FormulaNode,
  type Sheet,
  type SheetChart,
  type SheetChartSeries,
} from '../../core';
import { cellText } from '../sheet-cells';
import { placedRange } from '../sheet-navigation';
import type { ChartSource } from './drawings.types';

interface ChartCell {
  readonly sheet: Sheet;
  readonly row: number;
  readonly col: number;
}

const MAX_POINTS = 4096;

const KINDS: Readonly<Record<SheetChartKind, ChartKind>> = {
  [SheetChartKind.Column]: ChartKind.Column,
  [SheetChartKind.Bar]: ChartKind.Bar,
  [SheetChartKind.Line]: ChartKind.Line,
  [SheetChartKind.Area]: ChartKind.Area,
  [SheetChartKind.Pie]: ChartKind.Pie,
  [SheetChartKind.Doughnut]: ChartKind.Doughnut,
  [SheetChartKind.Scatter]: ChartKind.Scatter,
  [SheetChartKind.Radar]: ChartKind.Radar,
  [SheetChartKind.Bubble]: ChartKind.Bubble,
  [SheetChartKind.Stock]: ChartKind.Stock,
};

const PAIR_KINDS: ReadonlySet<SheetChartKind> = new Set([
  SheetChartKind.Scatter,
  SheetChartKind.Bubble,
]);

const FIXED_KINDS: ReadonlySet<SheetChartKind> = new Set([
  SheetChartKind.Radar,
  SheetChartKind.Bubble,
  SheetChartKind.Stock,
]);

const MEASURES: Readonly<Record<SheetChartBubbleMeasure, ChartBubbleMeasure>> = {
  [SheetChartBubbleMeasure.Area]: ChartBubbleMeasure.Area,
  [SheetChartBubbleMeasure.Width]: ChartBubbleMeasure.Width,
};

const STACKINGS: Readonly<Record<SheetChartStacking, ChartStacking>> = {
  [SheetChartStacking.None]: ChartStacking.None,
  [SheetChartStacking.Stacked]: ChartStacking.Stacked,
  [SheetChartStacking.Percent]: ChartStacking.Percent,
};

const MARKS: Readonly<Record<SheetChartMark, ChartMark>> = {
  [SheetChartMark.Column]: ChartMark.Column,
  [SheetChartMark.Line]: ChartMark.Line,
  [SheetChartMark.Area]: ChartMark.Area,
};

const QUOTES: Readonly<Record<SheetChartQuote, ChartQuote>> = {
  [SheetChartQuote.Open]: ChartQuote.Open,
  [SheetChartQuote.High]: ChartQuote.High,
  [SheetChartQuote.Low]: ChartQuote.Low,
  [SheetChartQuote.Close]: ChartQuote.Close,
};

const AXES: Readonly<Record<SheetChartSeriesAxis, ChartSeriesAxis>> = {
  [SheetChartSeriesAxis.Primary]: ChartSeriesAxis.Primary,
  [SheetChartSeriesAxis.Secondary]: ChartSeriesAxis.Secondary,
};

const GAPS: Readonly<Record<SheetChartGaps, ChartGaps>> = {
  [SheetChartGaps.Break]: ChartGaps.Break,
  [SheetChartGaps.Connect]: ChartGaps.Connect,
};

const resolved = (node: FormulaNode, source: ChartSource): FormulaNode | undefined =>
  node.kind === FormulaReferenceKind.Name
    ? source.book.names.resolve(node.name, source.sheet)?.ast
    : node;

const sheetOf = (name: string | undefined, source: ChartSource): Sheet | undefined =>
  name === undefined ? source.sheet : source.book.sheet(name);

const cellsIn = (sheet: Sheet, range: CellRange): ChartCell[] => {
  const cells: ChartCell[] = [];

  for (let row = range.top; row <= range.bottom && cells.length < MAX_POINTS; row += 1) {
    for (let col = range.left; col <= range.right && cells.length < MAX_POINTS; col += 1) {
      cells.push({ sheet, row, col });
    }
  }
  return cells;
};

const cellsOf = (node: FormulaNode | undefined, source: ChartSource): ChartCell[] => {
  const target = node === undefined ? undefined : resolved(node, source);
  const placed = target === undefined ? undefined : placedRange(target);
  const sheet = placed === undefined ? undefined : sheetOf(placed.sheet, source);

  return placed === undefined || sheet === undefined || placed.book !== undefined
    ? []
    : cellsIn(sheet, placed.range);
};

const valueOf = (cell: ChartCell): ChartValue => {
  const value = cell.sheet.cells.get(cell.row, cell.col);

  return value.kind === CellValueKind.Number ? value.value : null;
};

const textOf = (cell: ChartCell, source: ChartSource): string =>
  cellText(source.book, cell.sheet, cell.row, cell.col, source.locale);

const nameOf = (
  name: FormulaNode | string | undefined,
  index: number,
  source: ChartSource,
): string => {
  if (typeof name === 'string') {
    return name;
  }

  const [first] = cellsOf(name, source);
  const text = first === undefined ? '' : textOf(first, source);

  return text === '' ? source.seriesName(index + 1) : text;
};

const labelsOf = (chart: SheetChart, source: ChartSource, count: number): ChartCategories => {
  const lead =
    chart.series.find((series) => series.axis !== SheetChartSeriesAxis.Secondary) ??
    chart.series[0];

  const cells = cellsOf(lead?.categories, source);

  return {
    kind: ChartCategoriesKind.Text,
    labels: Array.from({ length: count }, (_, index) => {
      const cell = cells[index];

      return cell === undefined ? String(index + 1) : textOf(cell, source);
    }),
  };
};

const isText = (cell: ChartCell): boolean =>
  cell.sheet.cells.get(cell.row, cell.col).kind === CellValueKind.String;

const xValuesOf = (entry: SheetChartSeries, source: ChartSource, count: number): number[] => {
  const cells = cellsOf(entry.categories, source);
  const numbered = cells.some(isText);

  return Array.from({ length: count }, (_, index) => {
    const cell = numbered ? undefined : cells[index];
    const value = cell === undefined ? null : valueOf(cell);

    return value ?? index + 1;
  });
};

const sizesOf = (entry: SheetChartSeries, source: ChartSource): readonly ChartValue[] =>
  cellsOf(entry.sizes ?? entry.values, source).map((cell) =>
    entry.sizes === undefined ? 1 : valueOf(cell),
  );

const pairsOf = (
  chart: SheetChart,
  source: ChartSource,
  series: readonly ChartSeries[],
  count: number,
): Pick<ChartSpec, 'categories' | 'series'> => {
  const own = chart.series.map((entry) => xValuesOf(entry, source, count));
  const [first = []] = own;
  const shared = own.every((values) => isEqual(values, first));

  return {
    categories: { kind: ChartCategoriesKind.Number, values: shared ? first : [] },
    series: shared
      ? series
      : series.map((entry, index) => ({
          ...entry,
          x: own[index]?.slice(0, entry.values.length),
        })),
  };
};

export const isAdjustable = ({ kind, series }: SheetChart): boolean =>
  !FIXED_KINDS.has(kind) &&
  series.every((entry) => entry.mark === undefined && entry.axis === undefined);

export const chartSpecOf = (chart: SheetChart, source: ChartSource): ChartSpec => {
  const { bubbles } = chart;

  const series = chart.series.map((entry, index): ChartSeries => ({
    id: `series-${String(index)}`,
    name: nameOf(entry.name, index, source),
    values: cellsOf(entry.values, source).map(valueOf),
    sizes: chart.kind === SheetChartKind.Bubble ? sizesOf(entry, source) : undefined,
    mark: entry.mark === undefined ? undefined : MARKS[entry.mark],
    axis: entry.axis === undefined ? undefined : AXES[entry.axis],
    quote: entry.quote === undefined ? undefined : QUOTES[entry.quote],
  }));

  const count = series.reduce((longest, entry) => Math.max(longest, entry.values.length), 0);

  const plotted = PAIR_KINDS.has(chart.kind)
    ? pairsOf(chart, source, series, count)
    : { categories: labelsOf(chart, source, count), series };

  return {
    ...plotted,
    kind: KINDS[chart.kind],
    stacking: STACKINGS[chart.stacking],
    gaps: GAPS[chart.gaps],
    hole: chart.hole,
    bubbles: bubbles === undefined ? undefined : { scale: bubbles.scale, by: MEASURES[bubbles.by] },
  };
};
