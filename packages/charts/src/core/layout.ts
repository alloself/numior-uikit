import { sortBy, uniq, uniqBy } from 'lodash-es';
import { layoutBars, type BarStack } from './bars';
import { layoutCandles } from './candles';
import { layoutLines, type LineMarks } from './lines';
import { layoutSlices } from './pies';
import {
  ChartCategoriesKind,
  ChartGaps,
  ChartKind,
  ChartSeriesAxis,
  ChartStacking,
  NumberStyle,
  SceneLineRole,
  SceneTextRole,
  type Box,
  type ChartScene,
  type ChartSeries,
  type ChartSize,
  type ChartSlot,
  type ChartSpec,
  type LayoutOptions,
  type SceneCandle,
  type SceneLine,
  type ScenePoint,
  type SceneText,
} from './chart.types';
import { estimateWidth, numberFormatter, numberStyle, timeFormatter, truncated } from './format';
import {
  bandScale,
  linearScale,
  logScale,
  niceDomain,
  type BandScale,
  type NiceDomain,
} from './scales';
import { bubbleInset, bubbleRadius, withBubbleRoom, withBubbleTime } from './bubbles';
import { categoryCount, placesPairs, xValuesOf } from './pairs';
import { radarScene, radarWeb, type RadarWeb } from './radar';
import {
  EMPTY_EXTENT,
  LayerMark,
  domainOf,
  finite,
  finiteSpan,
  markOf,
  positiveOnly,
  quoted,
  risesFromZero,
  valueSides,
  type Extent,
  type ValueSide,
  type ValueSides,
} from './sides';
import { timeDomain, timeGrain, timeTicks } from './time';
import { timeZoneOf } from './zone';

interface CategoryLabel {
  readonly index: number;
  readonly text: string;
}

interface Across {
  readonly min: number;
  readonly max: number;
  readonly ticks: readonly number[];
  readonly texts: readonly string[];
}

interface ScatterPlacement {
  readonly at: (series: ChartSeries, index: number) => number | undefined;
  readonly lines: readonly SceneLine[];
}

interface AxisSide extends ValueSide {
  readonly domain: NiceDomain;
  readonly texts: readonly string[];
}

interface FrameBase {
  readonly spec: ChartSpec;
  readonly count: number;
  readonly sides: ValueSides;
  readonly labels: readonly CategoryLabel[];
  readonly span: Extent | undefined;
  readonly web: RadarWeb | undefined;
}

interface Typography {
  readonly fontSize: number;
  readonly line: number;
  readonly measure: (text: string, fontSize: number) => number;
}

interface Frame extends Typography {
  readonly spec: ChartSpec;
  readonly size: ChartSize;
  readonly rtl: boolean;
  readonly main: AxisSide;
  readonly other: AxisSide | undefined;
  readonly count: number;
  readonly labels: readonly CategoryLabel[];
  readonly across: Across | undefined;
  readonly span: Extent | undefined;
  readonly web: RadarWeb | undefined;
}

interface SideScale {
  readonly side: AxisSide;
  readonly value: (value: number) => number;
}

export const CHART_FONT_SIZE = 12;

const PADDING = 4;

const TICK_GAP = 8;

const SLOTS: readonly ChartSlot[] = [1, 2, 3, 4, 5, 6, 7, 8];

const CATEGORY_SHARE = 0.4;

const MARKER_ROOM = 40;

const HOLE = 0.6;

const MOST_TICKS = 5;

const FEWEST_TICKS = 2;

const CLIP_SLACK = 1;

const ROUNDING = 1e-6;

const MOST_LABELS = 2000;

const NO_MOMENTS: Across = { min: 0, max: 1, ticks: [], texts: [] };

const BANDED_MARKS: ReadonlySet<LayerMark> = new Set([LayerMark.Column, LayerMark.Quote]);

const HALF_DAY = 12 * 60 * 60 * 1000;

const slotsOf = (spec: ChartSpec): ChartSlot[] => {
  const lead = spec.series.findIndex((item) => quoted(spec, item));

  return spec.series.map(
    (item, index) => item.slot ?? SLOTS[quoted(spec, item) ? lead : index] ?? 0,
  );
};

const linear = (spec: ChartSpec): boolean =>
  spec.series.length === 0
    ? spec.kind !== ChartKind.Column && spec.kind !== ChartKind.Bar
    : spec.series.every((item) => !BANDED_MARKS.has(markOf(spec, item)));

const pointAt = (frame: Frame, band: BandScale): ((index: number) => number) => {
  const { spec, span } = frame;

  if (
    !linear(spec) ||
    spec.categories.kind === ChartCategoriesKind.Text ||
    spec.categories.values.length < 2 ||
    span === undefined
  ) {
    return band.center;
  }

  const { values } = spec.categories;
  const [first, last] = span;
  const position = linearScale([first, last], [band.center(0), band.center(values.length - 1)]);
  const start = position(first);

  if (values.every(Number.isFinite)) {
    return (index) => position(values[index] ?? first);
  }

  const placed = values.reduce<number[]>((found, value, index) => {
    found.push(Number.isFinite(value) ? position(value) : (found[index - 1] ?? start));
    return found;
  }, []);

  return (index) => placed[index] ?? start;
};

const placedSeries = (
  { categories }: ChartSpec,
  series: readonly ChartSeries[],
): readonly ChartSeries[] => {
  if (categories.kind === ChartCategoriesKind.Text || categories.values.every(Number.isFinite)) {
    return series;
  }
  return series.map((item) => ({
    ...item,
    values: item.values.map((entry, index) =>
      Number.isFinite(categories.values[index]) ? entry : null,
    ),
  }));
};

const finiteLabel = (value: number | undefined, format: (value: number) => string): string =>
  value === undefined || !Number.isFinite(value) ? '' : format(value);

const categoryText = (
  spec: ChartSpec,
  options: LayoutOptions,
  locale: string,
): ((index: number) => string) => {
  if (spec.categories.kind === ChartCategoriesKind.Text) {
    const { labels } = spec.categories;

    return (index) => labels[index] ?? '';
  }

  const { values } = spec.categories;

  if (spec.categories.kind === ChartCategoriesKind.Number) {
    const plain = numberFormatter(locale, NumberStyle.Plain);

    return (index) => finiteLabel(values[index], (value) => plain(value, 0));
  }

  const zone = timeZoneOf(options.timeZone);
  const { unit, context } = timeGrain(values, zone);
  const format = options.formatTime ?? timeFormatter(locale, context, zone.name);

  return (index) => finiteLabel(values[index], (value) => format(value, unit));
};

const labelStride = (count: number): number => Math.max(1, Math.ceil(count / MOST_LABELS));

const typographyOf = (options: LayoutOptions): Typography => {
  const fontSize = options.fontSize ?? CHART_FONT_SIZE;

  return {
    fontSize,
    line: Math.ceil(fontSize * 1.25),
    measure: options.measure ?? estimateWidth,
  };
};

const categoryLabels = (count: number, text: (index: number) => string): CategoryLabel[] => {
  const stride = labelStride(count);

  return Array.from({ length: Math.ceil(count / stride) }).reduce<CategoryLabel[]>(
    (labels, _unused, place) => {
      const label = { index: place * stride, text: text(place * stride) };

      if (label.text !== '') {
        labels.push(label);
      }
      return labels;
    },
    [],
  );
};

const spanOf = (spec: ChartSpec): Extent | undefined => {
  const holders = spec.series.length === 0 ? [undefined] : spec.series;
  const lists = uniq(holders.map((series) => xValuesOf(spec, series)));

  return finiteSpan(lists.flatMap((values) => finiteSpan(values) ?? []));
};

const baseOf = (spec: ChartSpec, options: LayoutOptions): FrameBase => {
  const count = categoryCount(spec);

  return {
    spec,
    count,
    sides: valueSides(spec, count),
    labels: categoryLabels(count, categoryText(spec, options, options.locale ?? 'en')),
    span: spanOf(spec),
    web: undefined,
  };
};

const numberAcross = (span: Extent, options: LayoutOptions, ticks: number): Across => {
  const axis = niceDomain(span[0], span[1], { count: ticks });

  const format =
    options.formatNumber ??
    numberFormatter(
      options.locale ?? 'en',
      numberStyle(Math.max(Math.abs(axis.min), Math.abs(axis.max)), false),
    );

  return {
    min: axis.min,
    max: axis.max,
    ticks: axis.ticks,
    texts: axis.ticks.map((tick) => format(tick, axis.step)),
  };
};

const timeAcross = (span: Extent | undefined, options: LayoutOptions, ticks: number): Across => {
  if (span === undefined) {
    return NO_MOMENTS;
  }

  const zone = timeZoneOf(options.timeZone);
  const [low, high] = span;

  const found =
    low === high
      ? {
          ...timeTicks(low - HALF_DAY, high + HALF_DAY, ticks, zone.name),
          min: low - HALF_DAY,
          max: high + HALF_DAY,
        }
      : timeDomain(low, high, ticks, zone.name);

  const { unit, context } = timeGrain(found.values, zone);
  const format = options.formatTime ?? timeFormatter(options.locale ?? 'en', context, zone.name);

  return {
    min: found.min,
    max: found.max,
    ticks: found.values,
    texts: found.values.map((tick) => format(tick, unit)),
  };
};

const acrossOf = (base: FrameBase, options: LayoutOptions, ticks: number): Across | undefined => {
  const { spec, span } = base;

  if (!placesPairs(spec)) {
    return undefined;
  }

  switch (spec.categories.kind) {
    case ChartCategoriesKind.Number:
      return numberAcross(span ?? EMPTY_EXTENT, options, ticks);
    case ChartCategoriesKind.Time:
      return timeAcross(span, options, ticks);
    default:
      return undefined;
  }
};

const axisSide = (side: ValueSide, options: LayoutOptions, ticks: number): AxisSide => {
  const domain = domainOf(side, ticks);
  const largest = Math.max(Math.abs(domain.min), Math.abs(domain.max));

  const format =
    options.formatNumber ??
    numberFormatter(options.locale ?? 'en', numberStyle(largest, side.percent));

  return {
    ...side,
    domain,
    texts: domain.ticks.map((tick) => format(tick, side.log ? tick : domain.step, side.place)),
  };
};

const frameOf = (
  base: FrameBase,
  size: ChartSize,
  options: LayoutOptions,
  ticks: number,
): Frame => {
  const { spec, count, sides, labels, span, web } = base;

  return {
    ...typographyOf(options),
    spec,
    size,
    rtl: options.rtl ?? false,
    main: axisSide(sides.main, options, ticks),
    other: sides.other === undefined ? undefined : axisSide(sides.other, options, ticks),
    count,
    labels,
    across: acrossOf(base, options, ticks),
    span,
    web,
  };
};

const widest = (frame: Frame, texts: readonly string[]): number =>
  texts.reduce((width, text) => Math.max(width, frame.measure(text, frame.fontSize)), 0);

const widestLabel = (frame: Frame): number =>
  frame.labels.reduce(
    (width, label) => Math.max(width, frame.measure(label.text, frame.fontSize)),
    0,
  );

const titleRoom = (frame: Frame, title: string | undefined): number =>
  title === undefined || title === '' ? 0 : frame.line + TICK_GAP;

const valueMapper = (
  { domain, log }: AxisSide,
  range: readonly [number, number],
): ((value: number) => number) =>
  log ? logScale([domain.min, domain.max], range) : linearScale([domain.min, domain.max], range);

const baselineOf = ({ domain, log }: AxisSide, value: (value: number) => number): number =>
  value(log ? domain.min : Math.min(Math.max(0, domain.min), domain.max));

const axisSides = ({ main, other }: Frame): readonly AxisSide[] =>
  other === undefined ? [main] : [main, other];

const atEnd = ({ place }: AxisSide, { rtl }: Frame): boolean =>
  (place === ChartSeriesAxis.Secondary) !== rtl;

const spacedOut = (
  labels: readonly CategoryLabel[],
  at: (index: number) => number,
  room: number,
): CategoryLabel[] =>
  labels.reduce<CategoryLabel[]>((kept, label) => {
    const last = kept.at(-1);

    if (last === undefined || Math.abs(at(label.index) - at(last.index)) >= room - ROUNDING) {
      kept.push(label);
    }
    return kept;
  }, []);

const bounded = ({ axis }: AxisSide): boolean => axis.min !== undefined || axis.max !== undefined;

const clipOf = (frame: Frame, plot: Box): Box | undefined =>
  axisSides(frame).some(bounded)
    ? {
        x: plot.x - CLIP_SLACK,
        y: plot.y - CLIP_SLACK,
        width: plot.width + CLIP_SLACK * 2,
        height: plot.height + CLIP_SLACK * 2,
      }
    : undefined;

const valueLines = (
  { axis, domain, layers, log }: AxisSide,
  plot: Box,
  at: (tick: number) => number,
  horizontal: boolean,
  leading = true,
): SceneLine[] => {
  const ruled = axis.gridlines ?? leading;
  const based = ruled || leading || layers.some(risesFromZero);
  const zero = log || !based ? undefined : domain.ticks.find((tick) => tick === 0);

  return domain.ticks.reduce<SceneLine[]>((lines, tick) => {
    if (!ruled && tick !== zero) {
      return lines;
    }

    const position = at(tick);
    const role = tick === zero ? SceneLineRole.Baseline : SceneLineRole.Grid;

    lines.push(
      horizontal
        ? { role, x1: position, y1: plot.y, x2: position, y2: plot.y + plot.height }
        : { role, x1: plot.x, y1: position, x2: plot.x + plot.width, y2: position },
    );

    return lines;
  }, []);
};

const sideRoom = (frame: Frame, side: AxisSide): number =>
  widest(frame, side.texts) + TICK_GAP + titleRoom(frame, side.axis.title);

const verticalPlot = (frame: Frame, overhang: number): Box => {
  const { size, line } = frame;
  const ended = axisSides(frame).find((side) => atEnd(side, frame));
  const started = axisSides(frame).find((side) => !atEnd(side, frame));
  const bottom = line + TICK_GAP + titleRoom(frame, frame.spec.categoryAxis?.title);
  const left = PADDING + (started === undefined ? overhang : sideRoom(frame, started));
  const right = size.width - PADDING - (ended === undefined ? overhang : sideRoom(frame, ended));
  const top = PADDING + Math.ceil(frame.fontSize / 2);

  return {
    x: left,
    y: top,
    width: Math.max(right - left, 1),
    height: Math.max(size.height - PADDING - bottom - top, 1),
  };
};

const verticalTicks = (
  frame: Frame,
  plot: Box,
  side: AxisSide,
  value: (value: number) => number,
): SceneText[] => {
  const ended = atEnd(side, frame);

  return side.domain.ticks.map((tick, index) => ({
    role: SceneTextRole.ValueTick,
    text: side.texts[index] ?? '',
    x: ended ? plot.x + plot.width + TICK_GAP : plot.x - TICK_GAP,
    y: value(tick),
    anchor: ended ? 'start' : 'end',
    baseline: 'middle',
  }));
};

const columnScene = (frame: Frame): ChartScene => {
  const plot = verticalPlot(frame, 0);
  const right = plot.x + plot.width;
  const band = bandScale(frame.count, frame.rtl ? [right, plot.x] : [plot.x, right]);
  const texts: SceneText[] = [];

  const scales = axisSides(frame).map((side) => {
    const value = valueMapper(side, [plot.y + plot.height, plot.y]);

    for (const text of verticalTicks(frame, plot, side, value)) {
      texts.push(text);
    }
    return { side, value };
  });

  categoryTicks(frame, plot, pointAt(frame, band), texts);
  titles(frame, plot, texts, false);

  return sceneOf(frame, plot, band, scales, texts, false);
};

const categoryTicks = (
  frame: Frame,
  plot: Box,
  at: (index: number) => number,
  texts: SceneText[],
): void => {
  const room = Math.min(widestLabel(frame), plot.width);

  spacedOut(frame.labels, at, room + TICK_GAP).forEach((label) => {
    texts.push({
      role: SceneTextRole.CategoryTick,
      text: truncated(label.text, room, frame.fontSize, frame.measure),
      x: at(label.index),
      y: plot.y + plot.height + TICK_GAP,
      anchor: 'middle',
      baseline: 'top',
    });
  });
};

const scaledPlacement = (
  frame: Frame,
  plot: Box,
  across: Across,
  texts: SceneText[],
): ScatterPlacement => {
  const right = plot.x + plot.width;
  const x = linearScale([across.min, across.max], frame.rtl ? [right, plot.x] : [plot.x, right]);

  across.ticks.forEach((tick, index) => {
    texts.push({
      role: SceneTextRole.CategoryTick,
      text: across.texts[index] ?? '',
      x: x(tick),
      y: plot.y + plot.height + TICK_GAP,
      anchor: 'middle',
      baseline: 'top',
    });
  });

  return {
    at: (series, index) => {
      const value = xValuesOf(frame.spec, series)[index];

      return finite(value) ? x(value) : undefined;
    },
    lines: across.ticks.map((tick) => ({
      role: SceneLineRole.Grid,
      x1: x(tick),
      y1: plot.y,
      x2: x(tick),
      y2: plot.y + plot.height,
    })),
  };
};

const bandPlacement = (frame: Frame, plot: Box, texts: SceneText[]): ScatterPlacement => {
  const { spec, count, rtl } = frame;
  const inset = spec.kind === ChartKind.Bubble ? bubbleInset(spec, plot, count) : 0;
  const left = plot.x + inset;
  const right = plot.x + plot.width - inset;
  const band = bandScale(count, rtl ? [right, left] : [left, right]);

  categoryTicks(frame, plot, band.center, texts);

  return { at: (_series, index) => band.center(index), lines: [] };
};

const bubblesOf = (spec: ChartSpec, plot: Box, points: readonly ScenePoint[]): ScenePoint[] => {
  const radiusOf = bubbleRadius(spec, plot);

  return points.reduce<ScenePoint[]>((bubbles, point) => {
    const radius = radiusOf(point.series, point.index);

    if (radius !== undefined) {
      bubbles.push({ ...point, radius });
    }
    return bubbles;
  }, []);
};

const scatterScene = (frame: Frame): ChartScene => {
  const { across, main, spec } = frame;

  const overhang =
    across === undefined ? 0 : frame.measure(across.texts.at(-1) ?? '', frame.fontSize) / 2;

  const plot = verticalPlot(frame, overhang);
  const value = valueMapper(main, [plot.y + plot.height, plot.y]);
  const texts = verticalTicks(frame, plot, main, value);

  const placement =
    across === undefined
      ? bandPlacement(frame, plot, texts)
      : scaledPlacement(frame, plot, across, texts);

  titles(frame, plot, texts, false);

  const slots = slotsOf(spec);

  const points = main.layers.flatMap((layer) =>
    layer.series.flatMap(
      (item, order) =>
        layoutLines(
          {
            area: false,
            at: (index) => placement.at(item, index) ?? 0,
            value,
            baseline: baselineOf(main, value),
            positions: layer.positions.slice(order, order + 1),
            slots,
            markers: true,
            gaps: ChartGaps.Break,
          },
          [
            {
              ...item,
              values: item.values.map((entry, index) =>
                placement.at(item, index) === undefined ? null : entry,
              ),
            },
          ],
          frame.count,
          undefined,
        ).points,
    ),
  );

  return {
    width: frame.size.width,
    height: frame.size.height,
    plot,
    clip: clipOf(frame, plot),
    bars: [],
    candles: [],
    paths: [],
    slices: [],
    axis: undefined,
    radial: undefined,
    points: spec.kind === ChartKind.Bubble ? bubblesOf(spec, plot, points) : points,
    lines: [...valueLines(main, plot, value, false), ...placement.lines],
    texts,
    slots,
  };
};

const barCategoryWidth = (frame: Frame): number =>
  Math.min(widestLabel(frame), frame.size.width * CATEGORY_SHARE) + TICK_GAP;

const barPlot = (frame: Frame): Box => {
  const { size, rtl, line, main } = frame;
  const side = barCategoryWidth(frame) + titleRoom(frame, frame.spec.categoryAxis?.title);
  const bottom = line + TICK_GAP + titleRoom(frame, main.axis.title);
  const overhang = frame.measure(main.texts.at(-1) ?? '', frame.fontSize) / 2;
  const left = PADDING + (rtl ? overhang : side);
  const right = size.width - PADDING - (rtl ? side : overhang);

  return {
    x: left,
    y: PADDING,
    width: Math.max(right - left, 1),
    height: Math.max(size.height - PADDING * 2 - bottom, 1),
  };
};

const barScene = (frame: Frame): ChartScene => {
  const { rtl, main } = frame;
  const plot = barPlot(frame);
  const categoryWidth = barCategoryWidth(frame);

  const band = bandScale(frame.count, [plot.y, plot.y + plot.height]);

  const value = valueMapper(
    main,
    rtl ? [plot.x + plot.width, plot.x] : [plot.x, plot.x + plot.width],
  );

  const labelX = rtl ? plot.x + plot.width + TICK_GAP : plot.x - TICK_GAP;
  const texts: SceneText[] = [];

  main.domain.ticks.forEach((tick, index) => {
    texts.push({
      role: SceneTextRole.ValueTick,
      text: main.texts[index] ?? '',
      x: value(tick),
      y: plot.y + plot.height + TICK_GAP,
      anchor: 'middle',
      baseline: 'top',
    });
  });

  spacedOut(frame.labels, band.center, frame.line).forEach((label) => {
    texts.push({
      role: SceneTextRole.CategoryTick,
      text: truncated(label.text, categoryWidth - TICK_GAP, frame.fontSize, frame.measure),
      x: labelX,
      y: band.center(label.index),
      anchor: rtl ? 'start' : 'end',
      baseline: 'middle',
    });
  });

  titles(frame, plot, texts, true);

  return sceneOf(frame, plot, band, [{ side: main, value }], texts, true);
};

const sideTitle = (
  frame: Frame,
  plot: Box,
  title: { readonly role: SceneTextRole; readonly text: string; readonly ended: boolean },
): SceneText => ({
  role: title.role,
  text: title.text,
  x: title.ended ? frame.size.width - PADDING - frame.line / 2 : PADDING + frame.line / 2,
  y: plot.y + plot.height / 2,
  anchor: 'middle',
  baseline: 'middle',
  rotate: title.ended ? 90 : -90,
});

const titles = (frame: Frame, plot: Box, texts: SceneText[], horizontal: boolean): void => {
  const category = {
    role: SceneTextRole.CategoryTitle,
    text: frame.spec.categoryAxis?.title ?? '',
    ended: frame.rtl,
  };

  const values = axisSides(frame).map((side) => ({
    role: SceneTextRole.ValueTitle,
    text: side.axis.title ?? '',
    ended: atEnd(side, frame),
  }));

  const [below, beside] = horizontal ? [values, [category]] : [[category], values];

  for (const title of beside) {
    if (title.text === '') {
      continue;
    }

    texts.push(sideTitle(frame, plot, title));
  }
  for (const { role, text } of below) {
    if (text === '') {
      continue;
    }

    texts.push({
      role,
      text,
      x: plot.x + plot.width / 2,
      y: frame.size.height - PADDING,
      anchor: 'middle',
      baseline: 'bottom',
    });
  }
};

const barStacks = ({ side, value }: SideScale): BarStack[] => {
  const baseline = baselineOf(side, value);
  const columns = side.layers.find((layer) => layer.mark === LayerMark.Column);

  if (columns === undefined) {
    return [];
  }

  const { positions, series, stacking } = columns;
  const percent = stacking === ChartStacking.Percent;

  return stacking === ChartStacking.None
    ? series.map((item, order) => ({
        positions: positions.slice(order, order + 1),
        series: [item],
        percent,
        value,
        baseline,
      }))
    : [{ positions, series, percent, value, baseline }];
};

const candlesOf = (
  { count, rtl }: Frame,
  band: BandScale,
  slots: readonly ChartSlot[],
  { side, value }: SideScale,
): SceneCandle[] => {
  const quotes = side.layers.find((layer) => layer.mark === LayerMark.Quote);
  const [lead = 0] = quotes?.positions ?? [];

  return quotes === undefined
    ? []
    : layoutCandles({ band, mirrored: rtl, slot: slots[lead] ?? 0, value }, quotes.series, count);
};

const lineMarks = (
  frame: Frame,
  plot: Box,
  positions: readonly number[],
  { side, value }: SideScale,
): LineMarks[] =>
  side.layers.reduce<LineMarks[]>((marks, layer) => {
    if (BANDED_MARKS.has(layer.mark)) {
      return marks;
    }

    marks.push(
      layoutLines(
        {
          area: layer.mark === LayerMark.Area,
          at: (index) => positions[index] ?? 0,
          value,
          baseline: baselineOf(side, value),
          positions: layer.positions,
          slots: slotsOf(frame.spec),
          markers: plot.width / Math.max(frame.count, 1) >= MARKER_ROOM,
          gaps: frame.spec.gaps ?? ChartGaps.Break,
        },
        linear(frame.spec) ? placedSeries(frame.spec, layer.series) : layer.series,
        frame.count,
        layer.tops,
      ),
    );

    return marks;
  }, []);

const scaleLines = (
  { main, other }: Frame,
  plot: Box,
  scales: readonly SideScale[],
  horizontal: boolean,
): SceneLine[] => {
  const lines = scales.flatMap(({ side, value }) =>
    valueLines(side, plot, value, horizontal, side === main),
  );

  return other === undefined
    ? lines
    : uniqBy(
        sortBy(lines, (line) => (line.role === SceneLineRole.Baseline ? 0 : 1)),
        (line) => Math.round(line.y1),
      );
};

const pointsOf = (marks: readonly LineMarks[]): readonly ScenePoint[] => {
  const [only] = marks;

  return only !== undefined && marks.length === 1
    ? only.points
    : marks.flatMap((mark) => mark.points);
};

const sceneOf = (
  frame: Frame,
  plot: Box,
  band: BandScale,
  scales: readonly SideScale[],
  texts: readonly SceneText[],
  horizontal: boolean,
): ChartScene => {
  const { spec, size, count } = frame;
  const slots = slotsOf(spec);
  const at = pointAt(frame, band);
  const positions = Array.from({ length: count }, (_unused, index) => at(index));
  const marks = scales.flatMap((scale) => lineMarks(frame, plot, positions, scale));

  return {
    width: size.width,
    height: size.height,
    plot,
    clip: clipOf(frame, plot),
    bars: layoutBars(
      { horizontal, mirrored: frame.rtl && !horizontal, band, slots },
      sortBy(scales.flatMap(barStacks), (stack) => stack.positions[0]),
      count,
    ),
    candles: scales.flatMap((scale) => candlesOf(frame, band, slots, scale)),
    paths: marks.flatMap((mark) => mark.paths),
    points: pointsOf(marks),
    slices: [],
    axis: { horizontal, positions },
    radial: undefined,
    lines: scaleLines(frame, plot, scales, horizontal),
    texts,
    slots,
  };
};

const pieSlots = (spec: ChartSpec): ChartSlot[] =>
  Array.from({ length: categoryCount(spec) }, (_unused, index) => SLOTS[index] ?? 0);

const pieScene = (spec: ChartSpec, size: ChartSize): ChartScene => {
  const radius = Math.max(Math.min(size.width, size.height) / 2 - PADDING, 1);
  const slots = pieSlots(spec);
  const hole = spec.kind === ChartKind.Doughnut ? Math.min(Math.max(spec.hole ?? HOLE, 0), 0.9) : 0;

  return {
    width: size.width,
    height: size.height,
    plot: {
      x: size.width / 2 - radius,
      y: size.height / 2 - radius,
      width: radius * 2,
      height: radius * 2,
    },
    clip: undefined,
    bars: [],
    candles: [],
    paths: [],
    points: [],
    axis: undefined,
    radial: undefined,
    slices: layoutSlices(
      { cx: size.width / 2, cy: size.height / 2, radius, hole: radius * hole, slots },
      spec.kind === ChartKind.Pie ? spec.series.slice(0, 1) : spec.series,
    ),
    lines: [],
    texts: [],
    slots,
  };
};

const radarFrameScene = ({ spec, size, main }: Frame, web: RadarWeb): ChartScene =>
  radarScene({
    size,
    web,
    series: main.log ? spec.series.map(positiveOnly) : spec.series,
    slots: slotsOf(spec),
    markOf: (series) => markOf(spec, series),
    gaps: spec.gaps ?? ChartGaps.Break,
    ticks: main.domain.ticks,
    tickTexts: main.texts,
    ruled: main.axis.gridlines ?? true,
    scale: (range) => valueMapper(main, range),
  });

const ticksFit = (frame: Frame): boolean => {
  const { main } = frame;
  const count = Math.max(main.domain.ticks.length, frame.other?.domain.ticks.length ?? 0);

  if (frame.spec.kind === ChartKind.Bar) {
    return (widest(frame, main.texts) + TICK_GAP * 2) * count <= barPlot(frame).width;
  }

  if (frame.web !== undefined) {
    return (frame.line + TICK_GAP) * (count - 1) <= frame.web.radius;
  }

  const across =
    frame.across === undefined ||
    (widest(frame, frame.across.texts) + TICK_GAP * 2) * frame.across.texts.length <=
      verticalPlot(frame, 0).width;

  return across && (frame.line + TICK_GAP) * count <= frame.size.height;
};

const bubbleSpan = (span: Extent, spec: ChartSpec, size: ChartSize): Extent =>
  spec.categories.kind === ChartCategoriesKind.Time
    ? withBubbleTime(span, spec, size)
    : withBubbleRoom(span, spec, size, size.width);

const withBubbles = (base: FrameBase, size: ChartSize): FrameBase => {
  const { spec, sides, span } = base;
  const { main } = sides;

  const [low, high] = main.log
    ? [main.low, main.high]
    : withBubbleRoom([main.low, main.high], spec, size, size.height);

  return {
    ...base,
    sides: { ...sides, main: { ...main, low, high } },
    span: span === undefined ? undefined : bubbleSpan(span, spec, size),
  };
};

const withRoom = (base: FrameBase, size: ChartSize, options: LayoutOptions): FrameBase => {
  switch (base.spec.kind) {
    case ChartKind.Bubble:
      return withBubbles(base, size);
    case ChartKind.Radar: {
      const { count, labels } = base;
      const stride = labelStride(count);

      return { ...base, web: radarWeb({ ...typographyOf(options), size, count, labels, stride }) };
    }
    default:
      return base;
  }
};

const fittedFrame = (spec: ChartSpec, size: ChartSize, options: LayoutOptions): Frame => {
  const base = withRoom(baseOf(spec, options), size, options);
  let frame = frameOf(base, size, options, MOST_TICKS);

  for (let ticks = MOST_TICKS - 1; ticks >= FEWEST_TICKS && !ticksFit(frame); ticks -= 1) {
    frame = frameOf(base, size, options, ticks);
  }
  return frame;
};

export const layoutChart = (
  spec: ChartSpec,
  size: ChartSize,
  options: LayoutOptions = {},
): ChartScene => {
  if (spec.kind === ChartKind.Pie || spec.kind === ChartKind.Doughnut) {
    return pieScene(spec, size);
  }

  const frame = fittedFrame(spec, size, options);

  if (frame.web !== undefined) {
    return radarFrameScene(frame, frame.web);
  }

  switch (spec.kind) {
    case ChartKind.Bar:
      return barScene(frame);
    case ChartKind.Scatter:
    case ChartKind.Bubble:
      return scatterScene(frame);
    default:
      return columnScene(frame);
  }
};
