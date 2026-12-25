import {
  ChartGaps,
  SceneLineRole,
  ScenePathRole,
  SceneTextRole,
  type Box,
  type ChartScene,
  type ChartSeries,
  type ChartSize,
  type ChartSlot,
  type ScenePath,
  type ScenePoint,
  type SceneRing,
  type SceneText,
} from './chart.types';
import { truncated } from './format';
import { FULL_TURN, fixed, hundredths } from './geometry';
import { LayerMark, finite } from './sides';

interface RadarLabel {
  readonly index: number;
  readonly text: string;
}

interface WebOptions {
  readonly size: ChartSize;
  readonly count: number;
  readonly labels: readonly RadarLabel[];
  readonly stride: number;
  readonly fontSize: number;
  readonly line: number;
  readonly measure: (text: string, fontSize: number) => number;
}

export interface RadarWeb {
  readonly cx: number;
  readonly cy: number;
  readonly radius: number;
  readonly angles: readonly number[];
  readonly stride: number;
  readonly names: readonly SceneText[];
}

export interface RadarFrame {
  readonly size: ChartSize;
  readonly web: RadarWeb;
  readonly series: readonly ChartSeries[];
  readonly slots: readonly ChartSlot[];
  readonly markOf: (series: ChartSeries) => LayerMark;
  readonly gaps: ChartGaps;
  readonly ticks: readonly number[];
  readonly tickTexts: readonly string[];
  readonly ruled: boolean;
  readonly scale: (range: readonly [number, number]) => (value: number) => number;
}

type Web = Omit<RadarWeb, 'stride' | 'names'>;

interface Outline {
  readonly runs: readonly (readonly ScenePoint[])[];
  readonly whole: boolean;
}

const PADDING = 4;

const LABEL_GAP = 8;

const LABEL_SHARE = 0.3;

const FEWEST_RADIUS = 1;

const MARKER_ROOM = 24;

const UPRIGHT = 1e-6;

const ANCHOR_SHARES = { start: 0, middle: 0.5, end: 1 } as const;

const BASELINE_SHARES = { top: 0, middle: 0.5, bottom: 1 } as const;

const placeAt = ({ cx, cy, angles }: Web, index: number, reach: number) => {
  const angle = angles[index] ?? 0;

  return {
    x: hundredths(cx + reach * Math.sin(angle)),
    y: hundredths(cy - reach * Math.cos(angle)),
  };
};

const shapeOf = (points: readonly { readonly x: number; readonly y: number }[]): string =>
  points
    .map(({ x, y }, position) => `${position === 0 ? 'M' : 'L'}${fixed(x)},${fixed(y)}`)
    .join('');

const radiusFor = (
  { size, fontSize, line, measure }: WebOptions,
  labels: readonly RadarLabel[],
  angles: readonly number[],
): number => {
  const radius = labels.reduce(
    (least, { index, text }) => {
      const angle = angles[index] ?? 0;
      const across = Math.abs(Math.sin(angle));
      const along = Math.abs(Math.cos(angle));
      const width = size.width / 2 - PADDING - measure(text, fontSize);
      const height = size.height / 2 - PADDING - line;

      return Math.min(
        least,
        across > UPRIGHT ? width / across - LABEL_GAP : least,
        along > UPRIGHT ? height / along - LABEL_GAP : least,
      );
    },
    Math.min(size.width, size.height) / 2 - PADDING,
  );

  return Math.max(radius, FEWEST_RADIUS);
};

const leastStride = ({ size, count, line }: WebOptions): number => {
  const around = (Math.min(size.width, size.height) / 2) * FULL_TURN;

  return Math.max(1, Math.ceil((count * line) / Math.max(around, 1)));
};

const shownLabels = (options: WebOptions, stride: number): RadarLabel[] => {
  const { size, labels, fontSize, measure } = options;
  const room = size.width * LABEL_SHARE;

  return labels.reduce<RadarLabel[]>((shown, { index, text }) => {
    if (index % stride === 0) {
      shown.push({ index, text: truncated(text, room, fontSize, measure) });
    }
    return shown;
  }, []);
};

const labelText = (web: Web, { index, text }: RadarLabel): SceneText => {
  const angle = web.angles[index] ?? 0;
  const across = Math.sin(angle);
  const along = Math.cos(angle);
  const side = across > 0 ? 'start' : 'end';
  const level = along > 0 ? 'bottom' : 'top';

  return {
    role: SceneTextRole.CategoryTick,
    text,
    ...placeAt(web, index, web.radius + LABEL_GAP),
    anchor: Math.abs(across) < UPRIGHT ? 'middle' : side,
    baseline: Math.abs(along) < Math.SQRT1_2 ? 'middle' : level,
  };
};

const nameBox = (
  { x, y, text, anchor, baseline }: SceneText,
  { fontSize, measure }: WebOptions,
): Box => {
  const width = measure(text, fontSize);

  return {
    x: x - width * ANCHOR_SHARES[anchor],
    y: y - fontSize * BASELINE_SHARES[baseline],
    width,
    height: fontSize,
  };
};

const overlap = (left: Box, right: Box): boolean =>
  left.x < right.x + right.width &&
  right.x < left.x + left.width &&
  left.y < right.y + right.height &&
  right.y < left.y + left.height;

const crowded = (names: readonly SceneText[], options: WebOptions): boolean => {
  const boxes = names.map((name) => nameBox(name, options));

  return (
    boxes.length > 1 &&
    boxes.some((box, order) => {
      const next = boxes[(order + 1) % boxes.length];

      return next !== undefined && overlap(box, next);
    })
  );
};

export const radarWeb = (options: WebOptions): RadarWeb => {
  const { size, count } = options;
  const angles = Array.from({ length: count }, (_unused, index) => (index / count) * FULL_TURN);
  const steps = Math.ceil(leastStride(options) / options.stride);

  const webOf = (stride: number): RadarWeb => {
    const labels = shownLabels(options, stride);
    const radius = radiusFor(options, labels, angles);
    const web: Web = { cx: size.width / 2, cy: size.height / 2, radius, angles };

    return { ...web, stride, names: labels.map((label) => labelText(web, label)) };
  };

  let web = webOf(steps * options.stride);

  while (crowded(web.names, options)) {
    web = webOf(web.stride + options.stride);
  }
  return web;
};

const outlineOf = (points: readonly (ScenePoint | undefined)[]): Outline => {
  if (points.length === 0) {
    return { runs: [], whole: false };
  }

  const missing = points.indexOf(undefined);

  if (missing === -1) {
    return { runs: [points.flatMap((point) => point ?? [])], whole: true };
  }

  const runs: ScenePoint[][] = [];
  let run: ScenePoint[] = [];

  for (let step = 1; step <= points.length; step += 1) {
    const point = points[(missing + step) % points.length];

    if (point !== undefined) {
      run.push(point);
      continue;
    }
    if (run.length > 0) {
      runs.push(run);
    }
    run = [];
  }
  return { runs, whole: false };
};

const bridgesOf = (runs: readonly (readonly ScenePoint[])[]): ScenePoint[][] =>
  runs.reduce<ScenePoint[][]>((bridges, run, order) => {
    const from = run.at(-1);
    const to = runs[(order + 1) % runs.length]?.[0];

    if (from !== undefined && to !== undefined && from !== to) {
      bridges.push([from, to]);
    }
    return bridges;
  }, []);

const pathsOf = (
  frame: RadarFrame,
  web: Web,
  series: number,
  points: readonly (ScenePoint | undefined)[],
  { runs, whole }: Outline,
): { areas: ScenePath[]; lines: ScenePath[] } => {
  const slot = frame.slots[series] ?? 0;
  const connect = frame.gaps === ChartGaps.Connect;
  const item = frame.series[series];
  const filled = item !== undefined && frame.markOf(item) === LayerMark.Area && runs.length > 0;

  const rim = points.flatMap((point) => {
    if (point !== undefined) {
      return [point];
    }
    return connect ? [] : [{ x: web.cx, y: web.cy }];
  });

  const strokes = runs.reduce<ScenePath[]>((found, run) => {
    if (run.length > 1) {
      found.push({
        role: ScenePathRole.Line,
        series,
        slot,
        d: `${shapeOf(run)}${whole ? 'Z' : ''}`,
      });
    }
    return found;
  }, []);

  const bridges =
    connect && !whole
      ? bridgesOf(runs).map((pair) => ({
          role: ScenePathRole.Gap,
          series,
          slot,
          d: shapeOf(pair),
        }))
      : [];

  return {
    areas: filled ? [{ role: ScenePathRole.Area, series, slot, d: `${shapeOf(rim)}Z` }] : [],
    lines: [...strokes, ...bridges],
  };
};

export const radarScene = (frame: RadarFrame): ChartScene => {
  const { size, web, series, slots, ticks } = frame;
  const { angles, radius, stride } = web;
  const reach = frame.scale([0, radius]);
  const within = (value: number): number => Math.min(Math.max(reach(value), 0), radius);
  const markers = (radius * FULL_TURN) / Math.max(angles.length, 1) >= MARKER_ROOM;

  const outlines = series.map((item, position) => {
    const points = angles.map((_angle, index): ScenePoint | undefined => {
      const value = item.values[index];

      return finite(value)
        ? {
            series: position,
            index,
            value,
            ...placeAt(web, index, within(value)),
            slot: slots[position] ?? 0,
            marker: markers,
          }
        : undefined;
    });

    const outline = outlineOf(points);

    return { points: outline.runs, paths: pathsOf(frame, web, position, points, outline) };
  });

  const spokes = angles.reduce(
    (path, _angle, index) =>
      index % stride === 0
        ? path + shapeOf([{ x: web.cx, y: web.cy }, placeAt(web, index, radius)])
        : path,
    '',
  );

  const rings = ticks.reduce<SceneRing[]>((found, tick) => {
    const at = within(tick);

    if (at > 0 && (frame.ruled || tick === 0)) {
      found.push({
        role: tick === 0 ? SceneLineRole.Baseline : SceneLineRole.Grid,
        d: `${shapeOf(angles.map((_angle, index) => placeAt(web, index, at)))}Z`,
      });
    }
    return found;
  }, []);

  return {
    width: size.width,
    height: size.height,
    plot: { x: web.cx - radius, y: web.cy - radius, width: radius * 2, height: radius * 2 },
    clip: undefined,
    bars: [],
    candles: [],
    paths: [
      ...outlines.flatMap((outline) => outline.paths.areas),
      ...outlines.flatMap((outline) => outline.paths.lines),
    ],
    points: outlines.flatMap((outline) =>
      outline.points.flatMap((run) =>
        run.length > 1 ? run : run.map((point) => ({ ...point, marker: true })),
      ),
    ),
    slices: [],
    axis: undefined,
    radial: {
      cx: web.cx,
      cy: web.cy,
      radius,
      angles,
      rings: [{ role: SceneLineRole.Grid, d: spokes }, ...rings],
    },
    lines: [],
    texts: [
      ...web.names,
      ...ticks.map((tick, index): SceneText => ({
        role: SceneTextRole.ValueTick,
        text: frame.tickTexts[index] ?? '',
        x: web.cx - PADDING,
        y: web.cy - within(tick),
        anchor: 'end',
        baseline: 'middle',
      })),
    ],
    slots,
  };
};
