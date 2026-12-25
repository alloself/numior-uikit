import type { ChartHit, ChartScene, ChartSeries, ChartSpec } from '../core';
import { ChartKind } from '../core/chart.types';
import { finite, quoted, stackOf, stacksToPercent } from '../core/sides';
import { pairTitles, valueText } from './chart-table';
import type { CategoryName, NuiChartTooltipContent, NuiChartTooltipRow } from './chart.types';

const percents = new Map<string, Intl.NumberFormat>();

const percentText = (share: number, locale: string): string => {
  const known =
    percents.get(locale) ??
    new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });

  percents.set(locale, known);
  return known.format(share);
};

const seriesText = (
  spec: ChartSpec,
  series: ChartSeries,
  index: number,
  locale: string,
): string => {
  const value = series.values[index];
  const text = valueText(value, locale);

  if (!finite(value) || !stacksToPercent(spec, series)) {
    return text;
  }

  const total = stackOf(spec, series).reduce((sum, item) => {
    const part = item.values[index];

    return finite(part) ? sum + Math.abs(part) : sum;
  }, 0);

  return total === 0 ? text : `${text} · ${percentText(Math.abs(value) / total, locale)}`;
};

const sizeRow = (
  spec: ChartSpec,
  series: ChartSeries,
  index: number,
  locale: string,
  title: string,
): NuiChartTooltipRow[] =>
  spec.kind === ChartKind.Bubble
    ? [
        {
          key: 'size',
          slot: undefined,
          name: title,
          value: valueText(series.sizes?.[index], locale),
        },
      ]
    : [];

export const tooltipContent = (
  spec: ChartSpec,
  scene: ChartScene,
  hit: ChartHit,
  locale: string,
  name: CategoryName,
  sizeTitle: string,
): NuiChartTooltipContent => {
  const category = name(hit.index, hit.series);
  const series = hit.series === undefined ? undefined : spec.series[hit.series];
  const slice = scene.slices.find((item) => item.index === hit.index && item.series === hit.series);

  if (slice !== undefined) {
    return {
      title: category,
      rows: [
        {
          key: 'value',
          slot: slice.slot,
          name: spec.series.length > 1 ? (series?.name ?? '') : '',
          value: `${valueText(slice.value, locale)} · ${percentText(slice.share, locale)}`,
        },
      ],
    };
  }
  if (series !== undefined) {
    const titles = pairTitles(spec);

    return {
      title: series.name,
      rows: [
        { key: 'x', slot: undefined, name: titles.x, value: category },
        {
          key: 'y',
          slot: undefined,
          name: titles.y,
          value: valueText(series.values[hit.index], locale),
        },
        ...sizeRow(spec, series, hit.index, locale, sizeTitle),
      ],
    };
  }
  return {
    title: category,
    rows: spec.series.map((item, position) => ({
      key: item.id,
      slot: quoted(spec, item) ? undefined : scene.slots[position],
      name: item.name,
      value: seriesText(spec, item, hit.index, locale),
    })),
  };
};

export const tooltipText = (content: NuiChartTooltipContent): string =>
  `${content.title}: ${content.rows.map((row) => (row.name === '' ? row.value : `${row.name} ${row.value}`)).join(', ')}`;
