import {
  SheetChartKind,
  SheetChartQuote,
  SheetChartSeriesAxis,
  type SheetChart,
} from './drawing.types';

const NEEDED = [SheetChartQuote.High, SheetChartQuote.Low, SheetChartQuote.Close] as const;

export const hasPrices = ({ kind, series }: Pick<SheetChart, 'kind' | 'series'>): boolean => {
  if (kind !== SheetChartKind.Stock) {
    return false;
  }

  const quotes = series.filter(({ quote }) => quote !== undefined);
  const roles = new Set(quotes.map(({ quote }) => quote));
  const axes = new Set(quotes.map(({ axis }) => axis ?? SheetChartSeriesAxis.Primary));

  return (
    axes.size === 1 && roles.size === quotes.length && NEEDED.every((quote) => roles.has(quote))
  );
};
