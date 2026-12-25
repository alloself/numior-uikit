import {
  ChartKind,
  ChartMark,
  ChartScale,
  ChartSeriesAxis,
  ChartStacking,
  type ChartSeries,
  type ChartSpec,
  type ChartValueAxis,
} from './chart.types';
import { stackedTops, topsExtent, type StackTops } from './lines';
import { logDomain, niceDomain, type NiceDomain } from './scales';

export type Extent = readonly [number, number];

export type LayerMark = (typeof LayerMark)[keyof typeof LayerMark];

export interface MarkLayer {
  readonly mark: LayerMark;
  readonly positions: readonly number[];
  readonly series: readonly ChartSeries[];
  readonly stacking: ChartStacking;
  readonly tops: StackTops | undefined;
}

export interface ValueSide {
  readonly place: ChartSeriesAxis;
  readonly axis: ChartValueAxis;
  readonly layers: readonly MarkLayer[];
  readonly grounded: boolean;
  readonly percent: boolean;
  readonly log: boolean;
  readonly low: number;
  readonly high: number;
}

export interface ValueSides {
  readonly main: ValueSide;
  readonly other: ValueSide | undefined;
}

export const LayerMark = { ...ChartMark, Quote: 'quote' } as const;

export const EMPTY_EXTENT: Extent = [0, 1];

const MIXED_KINDS: ReadonlySet<ChartKind> = new Set([
  ChartKind.Column,
  ChartKind.Line,
  ChartKind.Area,
  ChartKind.Stock,
]);

const PLAIN_KINDS: ReadonlySet<ChartKind> = new Set([
  ChartKind.Scatter,
  ChartKind.Bubble,
  ChartKind.Radar,
  ChartKind.Stock,
]);

const DRAWING_ORDER = [LayerMark.Area, LayerMark.Column, LayerMark.Quote, LayerMark.Line] as const;

const GROUNDED_MARKS: ReadonlySet<LayerMark> = new Set([LayerMark.Area, LayerMark.Column]);

const AXES = [ChartSeriesAxis.Primary, ChartSeriesAxis.Secondary] as const;

export const finite = (value: number | null | undefined): value is number =>
  value !== null && value !== undefined && Number.isFinite(value);

export const finiteSpan = (values: readonly number[]): Extent | undefined => {
  let low = Infinity;
  let high = -Infinity;

  for (const value of values) {
    if (!Number.isFinite(value)) {
      continue;
    }

    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  return low > high ? undefined : [low, high];
};

const ownMark = (kind: ChartKind): ChartMark => {
  switch (kind) {
    case ChartKind.Line:
    case ChartKind.Scatter:
    case ChartKind.Bubble:
    case ChartKind.Radar:
    case ChartKind.Stock:
      return ChartMark.Line;
    case ChartKind.Area:
      return ChartMark.Area;
    default:
      return ChartMark.Column;
  }
};

const mixes = (kind: ChartKind): boolean => MIXED_KINDS.has(kind);

export const quoted = ({ kind }: ChartSpec, { quote }: ChartSeries): boolean =>
  kind === ChartKind.Stock && quote !== undefined;

export const risesFromZero = ({ mark }: MarkLayer): boolean => GROUNDED_MARKS.has(mark);

export const markOf = (spec: ChartSpec, series: ChartSeries): LayerMark => {
  const { kind } = spec;

  if (quoted(spec, series)) {
    return LayerMark.Quote;
  }
  if (kind === ChartKind.Radar) {
    return series.mark === ChartMark.Area ? ChartMark.Area : ChartMark.Line;
  }
  return (mixes(kind) ? series.mark : undefined) ?? ownMark(kind);
};

const axisOf = ({ kind }: ChartSpec, series: ChartSeries): ChartSeriesAxis =>
  (mixes(kind) ? series.axis : undefined) ?? ChartSeriesAxis.Primary;

const stackingOf = (spec: ChartSpec, mark: LayerMark): ChartStacking =>
  mark === ownMark(spec.kind) && !PLAIN_KINDS.has(spec.kind)
    ? (spec.stacking ?? ChartStacking.None)
    : ChartStacking.None;

export const stackOf = (spec: ChartSpec, series: ChartSeries): readonly ChartSeries[] => {
  const mark = markOf(spec, series);

  return stackingOf(spec, mark) === ChartStacking.None
    ? [series]
    : spec.series.filter(
        (item) => markOf(spec, item) === mark && axisOf(spec, item) === axisOf(spec, series),
      );
};

export const stacksToPercent = (spec: ChartSpec, series: ChartSeries): boolean =>
  stackingOf(spec, markOf(spec, series)) === ChartStacking.Percent;

const stackedExtent = (series: readonly ChartSeries[], count: number): Extent => {
  const sums = Array.from({ length: count }, (_unused, index) =>
    series.reduce(
      (total, item) => {
        const value = item.values[index];

        if (!finite(value)) {
          return total;
        }
        return value > 0
          ? { positive: total.positive + value, negative: total.negative }
          : { positive: total.positive, negative: total.negative + value };
      },
      { positive: 0, negative: 0 },
    ),
  );

  return finiteSpan(sums.flatMap((sum) => [sum.positive, sum.negative])) ?? EMPTY_EXTENT;
};

const spanAbove = (series: readonly ChartSeries[], floor: number): Extent | undefined => {
  let low = Infinity;
  let high = -Infinity;

  for (const item of series) {
    for (const value of item.values) {
      if (!finite(value) || value <= floor) {
        continue;
      }

      low = Math.min(low, value);
      high = Math.max(high, value);
    }
  }
  return low > high ? undefined : [low, high];
};

const extentOf = (layer: MarkLayer, count: number): Extent | undefined => {
  if (layer.stacking === ChartStacking.None) {
    return spanAbove(layer.series, -Infinity);
  }

  const stacked =
    layer.tops === undefined ? stackedExtent(layer.series, count) : topsExtent(layer.tops);

  return layer.stacking === ChartStacking.Percent ? [stacked[0] < 0 ? -1 : 0, 1] : stacked;
};

const layersOf = (spec: ChartSpec, place: ChartSeriesAxis, count: number): MarkLayer[] =>
  DRAWING_ORDER.reduce<MarkLayer[]>((layers, mark) => {
    const positions = spec.series.reduce<number[]>((found, item, position) => {
      if (markOf(spec, item) === mark && axisOf(spec, item) === place) {
        found.push(position);
      }
      return found;
    }, []);

    if (positions.length === 0) {
      return layers;
    }

    const chosen = new Set(positions);
    const series = spec.series.filter((_item, position) => chosen.has(position));
    const stacking = stackingOf(spec, mark);
    const flat = mark === ChartMark.Column || stacking === ChartStacking.None;

    layers.push({
      mark,
      positions,
      series,
      stacking,
      tops: flat ? undefined : stackedTops(series, count, stacking === ChartStacking.Percent),
    });

    return layers;
  }, []);

export const positiveOnly = (series: ChartSeries): ChartSeries => ({
  ...series,
  values: series.values.map((value) => (finite(value) && value > 0 ? value : null)),
});

const valueSide = (
  spec: ChartSpec,
  place: ChartSeriesAxis,
  layers: readonly MarkLayer[],
  count: number,
): ValueSide => {
  const axis = (place === ChartSeriesAxis.Primary ? spec.valueAxis : spec.secondaryAxis) ?? {};
  const stacks = layers.some((layer) => layer.stacking !== ChartStacking.None);

  const positive =
    axis.scale === ChartScale.Log && !stacks
      ? spanAbove(
          layers.flatMap((layer) => layer.series),
          0,
        )
      : undefined;

  if (positive !== undefined) {
    return {
      place,
      axis,
      layers: layers.map((layer) => ({ ...layer, series: layer.series.map(positiveOnly) })),
      grounded: false,
      percent: false,
      log: true,
      low: positive[0],
      high: positive[1],
    };
  }

  const [low, high] =
    finiteSpan(layers.flatMap((layer) => extentOf(layer, count) ?? [])) ?? EMPTY_EXTENT;

  return {
    place,
    axis,
    layers,
    grounded: spec.kind === ChartKind.Radar || layers.some(risesFromZero),
    percent: layers.some((layer) => layer.stacking === ChartStacking.Percent),
    log: false,
    low,
    high,
  };
};

export const valueSides = (spec: ChartSpec, count: number): ValueSides => {
  const [main = valueSide(spec, ChartSeriesAxis.Primary, [], count), other] = AXES.reduce<
    ValueSide[]
  >((found, place) => {
    const layers = layersOf(spec, place, count);

    if (layers.length > 0) {
      found.push(valueSide(spec, place, layers, count));
    }
    return found;
  }, []);

  return { main, other };
};

const positiveOr = (bound: number | undefined, fallback: number): number =>
  bound !== undefined && bound > 0 ? bound : fallback;

export const domainOf = (side: ValueSide, ticks: number): NiceDomain => {
  const { axis, low, high } = side;

  if (side.percent) {
    const bottom = low < 0 ? -1 : 0;

    return low >= -1 && high <= 1
      ? niceDomain(bottom, 1, { min: bottom, max: 1, count: ticks })
      : niceDomain(low, high, { zero: true, count: ticks });
  }
  if (side.log) {
    return logDomain(positiveOr(axis.min, low), positiveOr(axis.max, high), ticks);
  }
  return niceDomain(low, high, {
    zero: side.grounded,
    min: axis.min,
    max: axis.max,
    count: ticks,
  });
};
