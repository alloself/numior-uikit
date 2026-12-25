export type ScenePathRole = (typeof ScenePathRole)[keyof typeof ScenePathRole];

export type SceneLineRole = (typeof SceneLineRole)[keyof typeof SceneLineRole];

export type SceneTextRole = (typeof SceneTextRole)[keyof typeof SceneTextRole];

export type ChartAxis = (typeof ChartAxis)[keyof typeof ChartAxis];

export type ChartScale = (typeof ChartScale)[keyof typeof ChartScale];

export type NumberStyle = (typeof NumberStyle)[keyof typeof NumberStyle];

export type TimeContext = (typeof TimeContext)[keyof typeof TimeContext];

export type BarEnd = (typeof BarEnd)[keyof typeof BarEnd];

export type ChartKind = (typeof ChartKind)[keyof typeof ChartKind];

export type ChartMark = (typeof ChartMark)[keyof typeof ChartMark];

export type ChartQuote = (typeof ChartQuote)[keyof typeof ChartQuote];

export type ChartSeriesAxis = (typeof ChartSeriesAxis)[keyof typeof ChartSeriesAxis];

export type ChartStacking = (typeof ChartStacking)[keyof typeof ChartStacking];

export type ChartBubbleMeasure = (typeof ChartBubbleMeasure)[keyof typeof ChartBubbleMeasure];

export type ChartGaps = (typeof ChartGaps)[keyof typeof ChartGaps];

export type ChartValue = number | null;

export type ChartSlot = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface ChartSeries {
  readonly id: string;
  readonly name: string;
  readonly values: readonly ChartValue[];
  readonly x?: readonly number[] | undefined;
  readonly sizes?: readonly ChartValue[] | undefined;
  readonly slot?: ChartSlot | undefined;
  readonly mark?: ChartMark | undefined;
  readonly axis?: ChartSeriesAxis | undefined;
  readonly quote?: ChartQuote | undefined;
}

export interface ChartBubbles {
  readonly title?: string | undefined;
  readonly scale?: number | undefined;
  readonly by?: ChartBubbleMeasure | undefined;
}

export type ChartCategories =
  | { readonly kind: typeof ChartCategoriesKind.Text; readonly labels: readonly string[] }
  | { readonly kind: typeof ChartCategoriesKind.Time; readonly values: readonly number[] }
  | { readonly kind: typeof ChartCategoriesKind.Number; readonly values: readonly number[] };

export interface ChartValueAxis {
  readonly title?: string | undefined;
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly scale?: ChartScale | undefined;
  readonly gridlines?: boolean | undefined;
}

export interface ChartCategoryAxis {
  readonly title?: string | undefined;
}

export interface ChartSpec {
  readonly kind: ChartKind;
  readonly categories: ChartCategories;
  readonly series: readonly ChartSeries[];
  readonly stacking?: ChartStacking | undefined;
  readonly gaps?: ChartGaps | undefined;
  readonly valueAxis?: ChartValueAxis | undefined;
  readonly secondaryAxis?: ChartValueAxis | undefined;
  readonly categoryAxis?: ChartCategoryAxis | undefined;
  readonly hole?: number | undefined;
  readonly bubbles?: ChartBubbles | undefined;
}

export interface ChartSize {
  readonly width: number;
  readonly height: number;
}

export interface TimeZone {
  readonly name: string;
  readonly offsetAt: (instant: number) => number;
}

export interface LayoutOptions {
  readonly rtl?: boolean | undefined;
  readonly locale?: string | undefined;
  readonly timeZone?: string | undefined;
  readonly fontSize?: number | undefined;
  readonly measure?: ((text: string, fontSize: number) => number) | undefined;
  readonly formatNumber?:
    | ((value: number, step: number, axis?: ChartSeriesAxis) => string)
    | undefined;
  readonly formatTime?: ((value: number, unit: TimeUnit) => string) | undefined;
}

export type TimeUnit = (typeof TimeUnit)[keyof typeof TimeUnit];

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface SceneBar extends Box {
  readonly series: number;
  readonly index: number;
  readonly value: number;
  readonly slot: ChartSlot;
  readonly path: string;
}

export interface ScenePath {
  readonly role: ScenePathRole;
  readonly series: number;
  readonly slot: ChartSlot;
  readonly d: string;
}

export interface ScenePoint {
  readonly series: number;
  readonly index: number;
  readonly value: number;
  readonly x: number;
  readonly y: number;
  readonly slot: ChartSlot;
  readonly marker: boolean;
  readonly radius?: number | undefined;
}

export interface SceneCandle {
  readonly index: number;
  readonly x: number;
  readonly half: number;
  readonly slot: ChartSlot;
  readonly falling: boolean;
  readonly path: string;
}

export interface SceneSlice {
  readonly series: number;
  readonly index: number;
  readonly value: number;
  readonly share: number;
  readonly from: number;
  readonly to: number;
  readonly inner: number;
  readonly outer: number;
  readonly slot: ChartSlot;
  readonly path: string;
  readonly x: number;
  readonly y: number;
}

export interface SceneLine {
  readonly role: SceneLineRole;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

export interface SceneText {
  readonly role: SceneTextRole;
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly anchor: 'start' | 'middle' | 'end';
  readonly baseline: 'top' | 'middle' | 'bottom';
  readonly rotate?: number | undefined;
}

export interface SceneAxis {
  readonly horizontal: boolean;
  readonly positions: readonly number[];
}

export interface SceneRing {
  readonly role: SceneLineRole;
  readonly d: string;
}

export interface SceneRadial {
  readonly cx: number;
  readonly cy: number;
  readonly radius: number;
  readonly angles: readonly number[];
  readonly rings: readonly SceneRing[];
}

export interface ChartHit {
  readonly index: number;
  readonly series: number | undefined;
}

export interface ChartScene {
  readonly width: number;
  readonly height: number;
  readonly plot: Box;
  readonly clip: Box | undefined;
  readonly bars: readonly SceneBar[];
  readonly candles: readonly SceneCandle[];
  readonly paths: readonly ScenePath[];
  readonly points: readonly ScenePoint[];
  readonly slices: readonly SceneSlice[];
  readonly axis: SceneAxis | undefined;
  readonly radial: SceneRadial | undefined;
  readonly lines: readonly SceneLine[];
  readonly texts: readonly SceneText[];
  readonly slots: readonly ChartSlot[];
}

export const ChartKind = {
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

export const ChartMark = { Column: 'column', Line: 'line', Area: 'area' } as const;

export const ChartQuote = { Open: 'open', High: 'high', Low: 'low', Close: 'close' } as const;

export const ChartSeriesAxis = { Primary: 'primary', Secondary: 'secondary' } as const;

export const ChartStacking = { None: 'none', Stacked: 'stacked', Percent: 'percent' } as const;

export const ChartBubbleMeasure = { Area: 'area', Width: 'width' } as const;

export const ChartGaps = { Break: 'break', Connect: 'connect' } as const;

export const TimeUnit = {
  Second: 'second',
  Minute: 'minute',
  Hour: 'hour',
  Day: 'day',
  Week: 'week',
  Month: 'month',
  Year: 'year',
} as const;

export const BarEnd = { Top: 'top', Bottom: 'bottom', Left: 'left', Right: 'right' } as const;

export const TimeContext = { None: 'none', Date: 'date', Year: 'year' } as const;

export const NumberStyle = {
  Plain: 'plain',
  Compact: 'compact',
  Percent: 'percent',
  Scientific: 'scientific',
} as const;

export const ChartCategoriesKind = { Text: 'text', Time: 'time', Number: 'number' } as const;

export const ChartScale = { Linear: 'linear', Log: 'log' } as const;

export const ScenePathRole = { Line: 'line', Area: 'area', Gap: 'gap' } as const;

export const SceneLineRole = { Grid: 'grid', Baseline: 'baseline' } as const;

export const SceneTextRole = {
  ValueTick: 'value-tick',
  CategoryTick: 'category-tick',
  ValueTitle: 'value-title',
  CategoryTitle: 'category-title',
} as const;

export const ChartAxis = { X: 'x', Y: 'y' } as const;
