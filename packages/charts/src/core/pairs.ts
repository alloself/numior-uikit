import { maxBy } from 'lodash-es';
import { ChartCategoriesKind, ChartKind, type ChartSeries, type ChartSpec } from './chart.types';

export const placesPairs = ({ kind }: Pick<ChartSpec, 'kind'>): boolean =>
  kind === ChartKind.Scatter || kind === ChartKind.Bubble;

const ownX = (spec: ChartSpec, series: ChartSeries): readonly number[] | undefined =>
  placesPairs(spec) && spec.categories.kind !== ChartCategoriesKind.Text ? series.x : undefined;

export const hasOwnX = (spec: ChartSpec): boolean =>
  spec.series.some((series) => ownX(spec, series) !== undefined);

export const listsPairs = (spec: ChartSpec): boolean =>
  spec.kind === ChartKind.Bubble || hasOwnX(spec);

export const xValuesOf = (spec: ChartSpec, series: ChartSeries | undefined): readonly number[] => {
  const own = series === undefined ? undefined : ownX(spec, series);

  return own ?? (spec.categories.kind === ChartCategoriesKind.Text ? [] : spec.categories.values);
};

export const categoryCount = (spec: ChartSpec): number => {
  const shared =
    spec.categories.kind === ChartCategoriesKind.Text
      ? spec.categories.labels.length
      : spec.categories.values.length;

  const longest = maxBy(spec.series, (series) => ownX(spec, series)?.length ?? 0);

  return Math.max(shared, longest === undefined ? 0 : (ownX(spec, longest)?.length ?? 0));
};
