import type { BandScale } from './scales';
import { BarEnd, type Box, type ChartSeries, type ChartSlot, type SceneBar } from './chart.types';

export interface BarFrame {
  readonly horizontal: boolean;
  readonly mirrored: boolean;
  readonly band: BandScale;
  readonly slots: readonly ChartSlot[];
}

export interface BarStack {
  readonly positions: readonly number[];
  readonly series: readonly ChartSeries[];
  readonly percent: boolean;
  readonly value: (value: number) => number;
  readonly baseline: number;
}

interface BarPlace {
  readonly start: number;
  readonly thickness: number;
}

interface Segment {
  readonly series: number;
  readonly index: number;
  readonly value: number;
  readonly from: number;
  readonly to: number;
  readonly start: number;
  readonly thickness: number;
  readonly round: boolean;
}

const MAX_THICKNESS = 24;

const SURFACE_GAP = 2;

const RADIUS = 4;

const fixed = (value: number): string => String(Math.round(value * 100) / 100);

const pathOf = (box: Box, end: BarEnd | undefined): string => {
  const { x, y, width, height } = box;
  const along = end === BarEnd.Top || end === BarEnd.Bottom;
  const radius = Math.min(RADIUS, along ? width / 2 : height / 2, along ? height : width);
  const r = fixed(radius);
  const arc = `A${r},${r} 0 0 1`;
  const [left, top, right, bottom] = [x, y, x + width, y + height].map(fixed);
  const [rightIn, bottomIn] = [x + width - radius, y + height - radius].map(fixed);
  const [leftIn, topIn] = [x + radius, y + radius].map(fixed);

  switch (end) {
    case BarEnd.Top:
      return `M${left},${bottom}V${topIn}${arc} ${leftIn},${top}H${rightIn}${arc} ${right},${topIn}V${bottom}Z`;
    case BarEnd.Bottom:
      return `M${left},${top}H${right}V${bottomIn}${arc} ${rightIn},${bottom}H${leftIn}${arc} ${left},${bottomIn}Z`;
    case BarEnd.Right:
      return `M${left},${top}H${rightIn}${arc} ${right},${topIn}V${bottomIn}${arc} ${rightIn},${bottom}H${left}Z`;
    case BarEnd.Left:
      return `M${right},${top}V${bottom}H${leftIn}${arc} ${left},${bottomIn}V${topIn}${arc} ${leftIn},${top}Z`;
    default:
      return `M${left},${top}H${right}V${bottom}H${left}Z`;
  }
};

const endOf = (frame: BarFrame, from: number, to: number): BarEnd => {
  if (frame.horizontal) {
    return to >= from ? 'right' : 'left';
  }
  return to <= from ? 'top' : 'bottom';
};

const barOf = (frame: BarFrame, segment: Segment): SceneBar | undefined => {
  const low = Math.min(segment.from, segment.to);
  const length = Math.abs(segment.to - segment.from);

  if (length < 0.5) {
    return undefined;
  }

  const box: Box = frame.horizontal
    ? { x: low, y: segment.start, width: length, height: segment.thickness }
    : { x: segment.start, y: low, width: segment.thickness, height: length };

  return {
    ...box,
    series: segment.series,
    index: segment.index,
    value: segment.value,
    slot: frame.slots[segment.series] ?? 0,
    path: pathOf(box, segment.round ? endOf(frame, segment.from, segment.to) : undefined),
  };
};

const valueAt = (series: ChartSeries, index: number): number | undefined => {
  const value = series.values[index];

  return value === null || value === undefined || !Number.isFinite(value) ? undefined : value;
};

const placeOf = (frame: BarFrame, stacks: number, stack: number, index: number): BarPlace => {
  const count = Math.max(stacks, 1);
  const gaps = SURFACE_GAP * (count - 1);
  const thickness = Math.max(Math.min(MAX_THICKNESS, (frame.band.width - gaps) / count), 1);
  const group = thickness * count + gaps;
  const first = frame.band.start(index) + (frame.band.width - group) / 2;
  const turn = frame.mirrored ? count - 1 - stack : stack;

  return { start: first + turn * (thickness + SURFACE_GAP), thickness };
};

const segmentStart = (stack: BarStack, base: number, top: number): number => {
  if (base === 0) {
    return stack.baseline;
  }

  const from = stack.value(base);

  return from + Math.sign(stack.value(top) - from) * SURFACE_GAP;
};

const segmentsOf = (stack: BarStack, place: BarPlace, index: number): Segment[] => {
  const values = stack.series.map((item) => valueAt(item, index) ?? 0);
  const total = stack.percent ? values.reduce((sum, value) => sum + Math.abs(value), 0) : 0;
  const lastPositive = values.findLastIndex((value) => value > 0);
  const lastNegative = values.findLastIndex((value) => value < 0);
  const sums = { positive: 0, negative: 0 };

  return values.reduce<Segment[]>((segments, value, order) => {
    if (value === 0) {
      return segments;
    }

    const side = value > 0 ? 'positive' : 'negative';
    const base = sums[side];
    const top = base + (total > 0 ? value / total : value);

    sums[side] = top;

    segments.push({
      ...place,
      series: stack.positions[order] ?? order,
      index,
      value,
      from: segmentStart(stack, base, top),
      to: stack.value(top),
      round: order === (value > 0 ? lastPositive : lastNegative),
    });

    return segments;
  }, []);
};

export const layoutBars = (
  frame: BarFrame,
  stacks: readonly BarStack[],
  count: number,
): SceneBar[] => {
  const bars: SceneBar[] = [];

  for (let index = 0; index < count; index += 1) {
    for (const [order, stack] of stacks.entries()) {
      for (const segment of segmentsOf(stack, placeOf(frame, stacks.length, order, index), index)) {
        const bar = barOf(frame, segment);

        if (bar === undefined) {
          continue;
        }

        bars.push(bar);
      }
    }
  }
  return bars;
};
