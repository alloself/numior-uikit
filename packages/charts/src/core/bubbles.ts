import { clamp } from 'lodash-es';
import { ChartBubbleMeasure, type ChartSize, type ChartSpec } from './chart.types';
import { finite, type Extent } from './sides';

export type BubbleRadius = (series: number, index: number) => number | undefined;

const LARGEST_SHARE = 0.25;

const LEAST_RADIUS = 2;

const LEAST_ROOM = 0.2;

const LARGEST_INSET = 0.4;

const DAY = 24 * 60 * 60 * 1000;

const largestSize = ({ series }: ChartSpec): number => {
  let largest = 0;

  for (const { sizes = [] } of series) {
    for (const size of sizes) {
      largest = finite(size) ? Math.max(largest, size) : largest;
    }
  }
  return largest;
};

const largestRadius = ({ bubbles }: ChartSpec, { width, height }: ChartSize): number =>
  (Math.min(width, height) * LARGEST_SHARE * Math.max(bubbles?.scale ?? 1, 0)) / 2;

export const bubbleRadius = (spec: ChartSpec, plot: ChartSize): BubbleRadius => {
  const largest = largestSize(spec);
  const most = largestRadius(spec, plot);
  const linear = spec.bubbles?.by === ChartBubbleMeasure.Width;

  return (series, index) => {
    const size = spec.series[series]?.sizes?.[index];

    if (!finite(size) || size <= 0) {
      return undefined;
    }

    const share = size / largest;

    return Math.max(most * (linear ? share : Math.sqrt(share)), LEAST_RADIUS);
  };
};

const roomAround = ([low, high]: Extent, lone: number, share: number): Extent => {
  const room = (high - low || lone) * share;

  return [low - room, high + room];
};

const roomShare = (spec: ChartSpec, size: ChartSize, length: number): number => {
  const radius = largestRadius(spec, size);

  return radius / Math.max(length - radius * 2, length * LEAST_ROOM, 1);
};

export const withBubbleRoom = (
  extent: Extent,
  spec: ChartSpec,
  size: ChartSize,
  length: number,
): Extent => {
  const [low, high] = extent;
  const [least, most] = roomAround(extent, Math.abs(high) || 1, roomShare(spec, size, length));

  return [low >= 0 ? clamp(least, 0, low) : least, high <= 0 ? clamp(most, high, 0) : most];
};

export const withBubbleTime = (extent: Extent, spec: ChartSpec, size: ChartSize): Extent =>
  roomAround(extent, DAY, roomShare(spec, size, size.width));

export const bubbleInset = (spec: ChartSpec, plot: ChartSize, count: number): number => {
  const most = plot.width * LARGEST_INSET;

  return clamp(largestRadius(spec, plot) - plot.width / Math.max(count, 1) / 2, 0, most);
};
