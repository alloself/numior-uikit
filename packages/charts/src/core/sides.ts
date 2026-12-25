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

export interface MarkLayer {
  readonly mark: ChartMark;
  readonly positions: readonly number[];
  readonly series: readonly ChartSeries[];
  readonly stacking: ChartStacking;
  readonly tops: StackTops | undefined;
}

export interface ValueSide {
  readonly place: ChartSeriesAxis;
  readonly axis: ChartValueAxis;
  readonly layers: readonly MarkLayer[];
  readonly percent: boolean;
  readonly log: boolean;
  readonly low: number;
  readonly high: number;
}

export interface ValueSides {
  readonly main: ValueSide;
  readonly other: ValueSide | undefined;
}

export const EMPTY_EXTENT: Extent = [0, 1];

const DRAWING_ORDER = [ChartMark.Area, ChartMark.Column, ChartMark.Line] as const;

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
      return ChartMark.Line;
    case ChartKind.Area:
      return ChartMark.Area;
    default:
      return ChartMark.Column;
  }
};

const mixes = (kind: ChartKind): boolean =>
  kind === ChartKind.Column || kind === ChartKind.Line || kind === ChartKind.Area;

export const markOf = ({ kind }: ChartSpec, series: ChartSeries): ChartMark =>
  (mixes(kind) ? series.mark : undefined) ?? ownMark(kind);

const axisOf = ({ kind }: ChartSpec, series: ChartSeries): ChartSeriesAxis =>
  (mixes(kind) ? series.axis : undefined) ?? ChartSeriesAxis.Primary;

const stackingOf = (spec: ChartSpec, mark: ChartMark): ChartStacking =>
  mark === ownMark(spec.kind) && spec.kind !== ChartKind.Scatter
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

const positiveOnly = (series: ChartSeries): ChartSeries => ({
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
    zero: side.layers.some((layer) => layer.mark !== ChartMark.Line),
    min: axis.min,
    max: axis.max,
    count: ticks,
  });
};
