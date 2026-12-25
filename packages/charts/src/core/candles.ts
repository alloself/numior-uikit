import {
  ChartQuote,
  type ChartSeries,
  type ChartSlot,
  type ChartValue,
  type SceneCandle,
} from './chart.types';
import type { BandScale } from './scales';
import { finite, finiteSpan } from './sides';

export interface CandleFrame {
  readonly band: BandScale;
  readonly mirrored: boolean;
  readonly slot: ChartSlot;
  readonly value: (value: number) => number;
}

type Quotes = Partial<Record<ChartQuote, readonly ChartValue[]>>;

const MAX_WIDTH = 24;

const LEAST_HALF = 1;

const crisp = (position: number): number => Math.floor(position) + 0.5;

const quotesOf = (series: readonly ChartSeries[]): Quotes =>
  series.reduce<Quotes>(
    (quotes, { quote, values }) => (quote === undefined ? quotes : { ...quotes, [quote]: values }),
    {},
  );

const bodyPath = (x: number, half: number, [top, bottom, high, low]: readonly number[]): string =>
  `M${x},${high}V${top}M${x - half},${top}H${x + half}V${bottom}H${x - half}ZM${x},${bottom}V${low}`;

export const layoutCandles = (
  { band, mirrored, slot, value }: CandleFrame,
  series: readonly ChartSeries[],
  count: number,
): SceneCandle[] => {
  const quotes = quotesOf(series);
  const half = Math.max(Math.floor(Math.min(MAX_WIDTH, band.width) / 2), LEAST_HALF);

  return Array.from({ length: count }).reduce<SceneCandle[]>((candles, _unused, index) => {
    const span = finiteSpan(series.flatMap(({ values }) => values[index] ?? []));

    if (span === undefined) {
      return candles;
    }

    const open = quotes[ChartQuote.Open]?.[index];
    const close = quotes[ChartQuote.Close]?.[index];
    const x = crisp(band.center(index));
    const [low, high] = span.map((bound) => crisp(value(bound)));
    const wick = `M${x},${high}V${low}`;
    const candle = { index, x, half, slot, falling: false };

    if (!finite(close)) {
      candles.push({ ...candle, path: wick });
    } else if (finite(open)) {
      const [bottom, top] = [Math.min(open, close), Math.max(open, close)].map((bound) =>
        crisp(value(bound)),
      );

      candles.push({
        ...candle,
        falling: close < open,
        path: bodyPath(x, half, [top ?? 0, bottom ?? 0, high ?? 0, low ?? 0]),
      });
    } else {
      candles.push({
        ...candle,
        path: `${wick}M${x},${crisp(value(close))}H${mirrored ? x - half : x + half}`,
      });
    }
    return candles;
  }, []);
};
