import type { FormulaNode } from '../formula/formula.types';

export type DrawingPlacement = (typeof DrawingPlacement)[keyof typeof DrawingPlacement];

export type DrawingAnchorKind = (typeof DrawingAnchorKind)[keyof typeof DrawingAnchorKind];

export type DrawingKind = (typeof DrawingKind)[keyof typeof DrawingKind];

export type SheetChartBubbleMeasure =
  (typeof SheetChartBubbleMeasure)[keyof typeof SheetChartBubbleMeasure];

export type SheetChartKind = (typeof SheetChartKind)[keyof typeof SheetChartKind];

export type SheetChartStacking = (typeof SheetChartStacking)[keyof typeof SheetChartStacking];

export type SheetChartForm = (typeof SheetChartForm)[keyof typeof SheetChartForm];

export type SheetChartRole = (typeof SheetChartRole)[keyof typeof SheetChartRole];

export type SheetChartQuote = (typeof SheetChartQuote)[keyof typeof SheetChartQuote];

export type SheetChartMark = (typeof SheetChartMark)[keyof typeof SheetChartMark];

export type SheetChartSeriesAxis = (typeof SheetChartSeriesAxis)[keyof typeof SheetChartSeriesAxis];

export type SheetChartGaps = (typeof SheetChartGaps)[keyof typeof SheetChartGaps];

export interface DrawingMark {
  readonly row: number;
  readonly col: number;
  readonly dx: number;
  readonly dy: number;
}

export interface DrawingSize {
  readonly width: number;
  readonly height: number;
}

export type DrawingAnchor =
  | {
      readonly kind: typeof DrawingAnchorKind.Cells;
      readonly placement: DrawingPlacement;
      readonly from: DrawingMark;
      readonly to: DrawingMark;
    }
  | ({
      readonly kind: typeof DrawingAnchorKind.Cell;
      readonly from: DrawingMark;
    } & DrawingSize)
  | ({
      readonly kind: typeof DrawingAnchorKind.Point;
      readonly x: number;
      readonly y: number;
    } & DrawingSize);

export interface SheetChartSeries {
  readonly name: FormulaNode | string | undefined;
  readonly categories: FormulaNode | undefined;
  readonly values: FormulaNode | undefined;
  readonly mark?: SheetChartMark | undefined;
  readonly axis?: SheetChartSeriesAxis | undefined;
  readonly sizes?: FormulaNode | undefined;
  readonly quote?: SheetChartQuote | undefined;
}

export interface SheetChartBubbles {
  readonly scale: number;
  readonly by: SheetChartBubbleMeasure;
}

export interface SheetChart {
  readonly kind: SheetChartKind;
  readonly title: string | undefined;
  readonly legend: boolean;
  readonly stacking: SheetChartStacking;
  readonly gaps: SheetChartGaps;
  readonly hole: number | undefined;
  readonly bubbles?: SheetChartBubbles | undefined;
  readonly series: readonly SheetChartSeries[];
}

export type DrawingContent =
  | {
      readonly kind: typeof DrawingKind.Picture;
      readonly media: string;
      readonly type: string;
      readonly bytes: Uint8Array;
    }
  | {
      readonly kind: typeof DrawingKind.Chart;
      readonly chart: SheetChart;
      readonly part?: string | undefined;
      readonly rewrite?: boolean | undefined;
    }
  | { readonly kind: typeof DrawingKind.Foreign; readonly label: string };

export interface DrawingSource {
  readonly part: string;
  readonly anchor: number;
}

export interface SheetDrawing {
  readonly id: string;
  readonly name: string;
  readonly alt: string;
  readonly anchor: DrawingAnchor;
  readonly content: DrawingContent;
  readonly source?: DrawingSource | undefined;
  readonly layer?: number | undefined;
}

export const DrawingPlacement = {
  TwoCell: 'twoCell',
  OneCell: 'oneCell',
  Absolute: 'absolute',
} as const;

export const DrawingAnchorKind = { Cells: 'cells', Cell: 'cell', Point: 'point' } as const;

export const DrawingKind = { Picture: 'picture', Chart: 'chart', Foreign: 'foreign' } as const;

export const SheetChartBubbleMeasure = { Area: 'area', Width: 'width' } as const;

export const SheetChartKind = {
  Column: 'column',
  Bar: 'bar',
  Line: 'line',
  Area: 'area',
  Pie: 'pie',
  Doughnut: 'doughnut',
  Scatter: 'scatter',
  Radar: 'radar',
  Bubble: 'bubble',
  Stock: 'stock',
} as const;

export const SheetChartForm = { ...SheetChartKind, Combo: 'combo' } as const;

export const SheetChartRole = {
  X: 'x',
  Y: 'y',
  Size: 'size',
  Open: 'open',
  High: 'high',
  Low: 'low',
  Close: 'close',
  Volume: 'volume',
} as const;

export const SheetChartQuote = {
  Open: 'open',
  High: 'high',
  Low: 'low',
  Close: 'close',
} as const;

export const SheetChartMark = { Column: 'column', Line: 'line', Area: 'area' } as const;

export const SheetChartSeriesAxis = { Primary: 'primary', Secondary: 'secondary' } as const;

export const SheetChartStacking = { None: 'none', Stacked: 'stacked', Percent: 'percent' } as const;

export const SheetChartGaps = { Break: 'break', Connect: 'connect' } as const;

export const LARGEST_BUBBLE_SCALE = 3;
