import type { ChartSpec, ChartValue } from '../core';
import { ChartCategoriesKind, ChartKind, TimeContext } from '../core/chart.types';
import { timeFormatter } from '../core/format';
import { timeGrain } from '../core/time';
import { timeZoneOf } from '../core/zone';
import { categoryCount, hasOwnX, listsPairs, placesPairs, xValuesOf } from '../core/pairs';
import type { CategoryName, PairTitles } from './chart.types';

interface ChartTableRow {
  readonly title: string;
  readonly cells: readonly string[];
}

interface ChartTableGroup {
  readonly id: string;
  readonly rows: readonly ChartTableRow[];
}

interface ChartTableOptions {
  readonly locale: string;
  readonly categoryName: CategoryName;
  readonly categoryTitle: string;
  readonly seriesTitle: string;
  readonly sizeTitle: string;
}

export interface ChartTable {
  readonly head: readonly string[];
  readonly groups: readonly ChartTableGroup[];
}

const numbers = new Map<string, Intl.NumberFormat>();

const MISSING = '—';

const numberFormat = (locale: string): Intl.NumberFormat => {
  const known = numbers.get(locale) ?? new Intl.NumberFormat(locale);

  numbers.set(locale, known);
  return known;
};

const finiteText = (value: number | undefined, format: (value: number) => string): string =>
  value === undefined || !Number.isFinite(value) ? MISSING : format(value);

export const categoryName = (
  spec: ChartSpec,
  locale: string,
  timeZone: string | undefined,
): CategoryName => {
  const { categories } = spec;

  const xOf = (index: number, series: number | undefined): number | undefined =>
    xValuesOf(spec, series === undefined ? undefined : spec.series[series])[index];

  switch (categories.kind) {
    case ChartCategoriesKind.Text:
      return (index) => categories.labels[index] ?? '';
    case ChartCategoriesKind.Number: {
      const format = numberFormat(locale);

      return (index, series) => finiteText(xOf(index, series), (value) => format.format(value));
    }
    case ChartCategoriesKind.Time: {
      const zone = timeZoneOf(timeZone);

      const moments = hasOwnX(spec)
        ? spec.series.flatMap((series) => xValuesOf(spec, series))
        : categories.values;

      const { unit } = timeGrain(moments, zone);
      const format = timeFormatter(locale, TimeContext.Year, zone.name);

      return (index, series) => finiteText(xOf(index, series), (value) => format(value, unit));
    }
  }
};

export const pairTitles = ({ categoryAxis, valueAxis }: ChartSpec): PairTitles => ({
  x: categoryAxis?.title ?? 'X',
  y: valueAxis?.title ?? 'Y',
});

export const categoryTexts = (spec: ChartSpec, name: CategoryName): readonly string[] =>
  Array.from({ length: categoryCount(spec) }, (_unused, index) => name(index));

export const valueText = (value: ChartValue | undefined, locale: string): string =>
  value === null || value === undefined || !Number.isFinite(value)
    ? MISSING
    : numberFormat(locale).format(value);

const tableByCategories = (
  spec: ChartSpec,
  { locale, categoryName: nameOf, categoryTitle }: ChartTableOptions,
): ChartTable => {
  const rows = categoryTexts(spec, nameOf).map((title, index) => ({
    title,
    cells: spec.series.map((series) => valueText(series.values[index], locale)),
  }));

  return {
    head: [
      placesPairs(spec) ? pairTitles(spec).x : categoryTitle,
      ...spec.series.map((series) => series.name),
    ],
    groups: [{ id: 'categories', rows }],
  };
};

const tableByPoints = (
  spec: ChartSpec,
  { locale, categoryName: nameOf, seriesTitle, sizeTitle }: ChartTableOptions,
): ChartTable => {
  const { x, y } = pairTitles(spec);
  const isSized = spec.kind === ChartKind.Bubble;

  return {
    head: [seriesTitle, x, y, ...(isSized ? [sizeTitle] : [])],
    groups: spec.series.map((series, position) => ({
      id: series.id,
      rows: series.values.map((value, index) => ({
        title: series.name,
        cells: [
          nameOf(index, position),
          valueText(value, locale),
          ...(isSized ? [valueText(series.sizes?.[index], locale)] : []),
        ],
      })),
    })),
  };
};

export const chartTable = (spec: ChartSpec, options: ChartTableOptions): ChartTable =>
  listsPairs(spec) ? tableByPoints(spec, options) : tableByCategories(spec, options);
