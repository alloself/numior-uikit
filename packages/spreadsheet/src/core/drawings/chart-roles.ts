import { isEqual } from 'lodash-es';
import type { CellRange } from '../cell.types';
import { FormulaNodeKind, type FormulaNode } from '../formula/formula.types';
import type { Sheet, Workbook } from '../workbook';
import { chartPlace, type ChartPlace } from './chart-place';
import { laneName, laneRange, laneValues, lanesNear, type ChartFrame } from './chart-table';
import {
  SheetChartKind,
  SheetChartMark,
  SheetChartQuote,
  SheetChartRole,
  SheetChartSeriesAxis,
  type SheetChart,
  type SheetChartSeries,
} from './drawing.types';

export type ChartPicks = ReadonlyMap<SheetChartRole, number>;

export interface ChartAnchor {
  readonly sheet: Sheet;
  readonly frame: ChartFrame;
}

export interface ChartRoles extends ChartAnchor {
  readonly picks: ChartPicks;
  readonly roles: readonly SheetChartRole[];
  readonly lanes: readonly number[];
}

type PriceRole = (typeof PRICE_ROLES)[number];

const PRICE_ROLES = [
  SheetChartRole.Open,
  SheetChartRole.High,
  SheetChartRole.Low,
  SheetChartRole.Close,
] as const;

const QUOTES: Readonly<Record<PriceRole, SheetChartQuote>> = {
  [SheetChartRole.Open]: SheetChartQuote.Open,
  [SheetChartRole.High]: SheetChartQuote.High,
  [SheetChartRole.Low]: SheetChartQuote.Low,
  [SheetChartRole.Close]: SheetChartQuote.Close,
};

const ROLES: Readonly<Record<SheetChartQuote, SheetChartRole>> = {
  [SheetChartQuote.Open]: SheetChartRole.Open,
  [SheetChartQuote.High]: SheetChartRole.High,
  [SheetChartQuote.Low]: SheetChartRole.Low,
  [SheetChartQuote.Close]: SheetChartRole.Close,
};

const BUBBLE_ROLES: readonly SheetChartRole[] = [
  SheetChartRole.X,
  SheetChartRole.Y,
  SheetChartRole.Size,
];

const STOCK_ROLES: readonly SheetChartRole[] = [...PRICE_ROLES, SheetChartRole.Volume];

const FREE_ROLES: ReadonlySet<SheetChartRole> = new Set([
  SheetChartRole.X,
  SheetChartRole.Size,
  SheetChartRole.Open,
  SheetChartRole.Volume,
]);

export const isFreeRole = (role: SheetChartRole): boolean => FREE_ROLES.has(role);

export const bubbleSeries = (
  frame: ChartFrame,
  picks: ChartPicks,
  before?: SheetChartSeries,
): SheetChartSeries[] => {
  const x = picks.get(SheetChartRole.X);
  const y = picks.get(SheetChartRole.Y);
  const size = picks.get(SheetChartRole.Size);

  const lead =
    y === undefined ? before : { name: laneName(frame, y), values: laneValues(frame, y) };

  return lead === undefined
    ? []
    : [
        {
          name: lead.name,
          categories: x === undefined ? undefined : laneValues(frame, x),
          values: lead.values,
          sizes: size === undefined ? undefined : laneValues(frame, size),
        },
      ];
};

export const stockSeries = (
  frame: ChartFrame,
  picks: ChartPicks,
  categories: FormulaNode | undefined,
  before: readonly SheetChartSeries[] = [],
): SheetChartSeries[] => {
  const volume = picks.get(SheetChartRole.Volume);
  const axis = volume === undefined ? undefined : SheetChartSeriesAxis.Secondary;

  const plain = (lane: number): SheetChartSeries => ({
    name: laneName(frame, lane),
    categories,
    values: laneValues(frame, lane),
  });

  const series: SheetChartSeries[] =
    volume === undefined ? [] : [{ ...plain(volume), mark: SheetChartMark.Column }];

  for (const role of PRICE_ROLES) {
    const lane = picks.get(role);

    const price =
      lane === undefined
        ? before.find(({ quote }) => quote === QUOTES[role] && !isFreeRole(role))
        : plain(lane);

    if (price === undefined) {
      continue;
    }

    series.push({ ...price, axis, quote: QUOTES[role] });
  }
  return series;
};

const firstPlace = (
  book: Workbook,
  home: Sheet,
  nodes: readonly SheetChartSeries['name'][],
): ChartPlace | undefined => {
  for (const node of nodes) {
    const place = chartPlace(book, home, node);

    if (place !== undefined) {
      return place;
    }
  }
  return undefined;
};

const isRow = ({ top, bottom, left, right }: CellRange): boolean =>
  top === bottom && left !== right;

export const anchorOf = (
  book: Workbook,
  home: Sheet,
  chart: SheetChart,
  nodes: readonly FormulaNode[],
): ChartAnchor | undefined => {
  const lead = firstPlace(book, home, nodes);

  if (lead === undefined) {
    return undefined;
  }

  const { sheet, range } = lead;
  const byRow = isRow(range);

  const name = firstPlace(
    book,
    home,
    chart.series.map((entry) => entry.name),
  );

  const start = byRow ? name?.range.left : name?.range.top;

  return {
    sheet,
    frame: {
      sheet: sheet.name,
      byRow,
      from: byRow ? range.left : range.top,
      to: byRow ? range.right : range.bottom,
      heading: name?.sheet === sheet ? start : undefined,
    },
  };
};

export const laneAt = (
  { sheet, frame }: ChartAnchor,
  place: ChartPlace | undefined,
): number | undefined => {
  const lane = frame.byRow ? place?.range.top : place?.range.left;

  return lane !== undefined &&
    place?.sheet === sheet &&
    isEqual(place.range, laneRange(frame, lane))
    ? lane
    : undefined;
};

export const isLost = (node: FormulaNode): boolean => node.kind === FormulaNodeKind.Error;

const nodesOf = ({ kind, series }: SheetChart): (readonly [SheetChartRole, FormulaNode])[] => {
  const [first] = series;

  const found: (readonly [SheetChartRole, FormulaNode | undefined])[] =
    kind === SheetChartKind.Bubble
      ? [
          [SheetChartRole.X, first?.categories],
          [SheetChartRole.Y, first?.values],
          [SheetChartRole.Size, first?.sizes],
        ]
      : series.map(({ quote, values }) => [
          quote === undefined ? SheetChartRole.Volume : ROLES[quote],
          values,
        ]);

  return found.flatMap(([role, node]) => (node === undefined ? [] : [[role, node] as const]));
};

const picksOf = (
  book: Workbook,
  home: Sheet,
  anchor: ChartAnchor,
  nodes: readonly (readonly [SheetChartRole, FormulaNode])[],
): ChartPicks | undefined => {
  const picks = new Map<SheetChartRole, number>();

  for (const [role, node] of nodes) {
    if (isLost(node)) {
      continue;
    }

    const lane = laneAt(anchor, chartPlace(book, home, node));

    if (lane === undefined || picks.has(role)) {
      return undefined;
    }

    picks.set(role, lane);
  }
  return picks;
};

const rolesOf = ({ kind, series }: SheetChart): readonly SheetChartRole[] => {
  if (kind === SheetChartKind.Stock) {
    return STOCK_ROLES;
  }
  return kind === SheetChartKind.Bubble && series.length === 1 ? BUBBLE_ROLES : [];
};

export const roleNodes = (chart: SheetChart): FormulaNode[] =>
  nodesOf(chart).map(([, node]) => node);

export const chartRoles = (
  book: Workbook,
  home: Sheet,
  chart: SheetChart,
): ChartRoles | undefined => {
  const roles = rolesOf(chart);
  const anchor = roles.length === 0 ? undefined : anchorOf(book, home, chart, roleNodes(chart));
  const picks = anchor === undefined ? undefined : picksOf(book, home, anchor, nodesOf(chart));

  return anchor === undefined || picks === undefined
    ? undefined
    : {
        ...anchor,
        picks,
        roles,
        lanes: lanesNear(anchor.sheet.cells, anchor.frame, [...picks.values()]).numbers,
      };
};

const exchanged = (
  picks: ChartPicks,
  role: SheetChartRole,
  lane: number | undefined,
): ChartPicks => {
  const next = new Map(picks);
  const before = picks.get(role);

  if (lane === undefined) {
    next.delete(role);
    return next;
  }

  const holder = [...picks].find(([other, held]) => other !== role && held === lane)?.[0];

  next.set(role, lane);

  if (holder === undefined) {
    return next;
  }
  if (before !== undefined) {
    next.set(holder, before);
  } else if (isFreeRole(holder)) {
    next.delete(holder);
  }
  return next;
};

export const withRole = (
  chart: SheetChart,
  { frame, picks }: ChartRoles,
  role: SheetChartRole,
  lane: number | undefined,
): SheetChart => {
  const next = exchanged(picks, role, lane);

  return {
    ...chart,
    series:
      chart.kind === SheetChartKind.Bubble
        ? bubbleSeries(frame, next, chart.series[0])
        : stockSeries(frame, next, chart.series[0]?.categories, chart.series),
  };
};
