import { maxBy } from 'lodash-es';
import type { CellStore } from '../cell-store';
import { CellValueKind, type CellRange } from '../cell.types';
import type { FormulaNode } from '../formula/formula.types';
import type { Sheet, Workbook } from '../workbook';
import { chartPlace } from './chart-place';
import {
  anchorOf,
  bubbleSeries,
  isLost,
  laneAt,
  roleNodes,
  stockSeries,
  type ChartAnchor,
  type ChartPicks,
} from './chart-roles';
import {
  chartTableOf,
  isDatedLane,
  laneName,
  laneRange,
  laneValues,
  lanesNear,
  type ChartData,
  type ChartTable,
} from './chart-table';
import {
  SheetChartForm,
  SheetChartGaps,
  SheetChartKind,
  SheetChartMark,
  SheetChartRole,
  SheetChartSeriesAxis,
  SheetChartStacking,
  type SheetChart,
  type SheetChartSeries,
} from './drawing.types';

interface ChartSource {
  readonly book: Workbook;
  readonly sheet: Sheet;
  readonly table: ChartTable;
  readonly turned?: ChartTable | undefined;
}

interface PriceFit {
  readonly table: ChartTable;
  readonly picks: ChartPicks;
  readonly share: number;
}

const DOUGHNUT_HOLE = 0.5;

const APART = 10;

const CHECKED_ROWS = 100;

const CHECKED_LANES = 16;

const MOST_ROWS = 0.5;

const { Open, High, Low, Close, Volume } = SheetChartRole;

const PRICE_ORDERS: readonly (readonly SheetChartRole[])[] = [
  [Open, High, Low, Close],
  [High, Low, Close],
];

const ROUND_KINDS: ReadonlySet<SheetChartForm> = new Set([
  SheetChartForm.Pie,
  SheetChartForm.Doughnut,
]);

const ROLE_FORMS: ReadonlySet<SheetChartForm> = new Set([
  SheetChartForm.Bubble,
  SheetChartForm.Stock,
]);

const MIXED_KINDS: ReadonlySet<SheetChartKind> = new Set([
  SheetChartKind.Column,
  SheetChartKind.Line,
  SheetChartKind.Area,
]);

const seriesOf = ({ frame, labels, lanes }: ChartTable): SheetChartSeries[] =>
  lanes.map((lane) => ({
    name: laneName(frame, lane),
    categories: labels === undefined ? undefined : laneValues(frame, labels),
    values: laneValues(frame, lane),
  }));

const pairSeries = (table: ChartTable): SheetChartSeries[] => {
  const [first, ...rest] = table.lanes;

  return seriesOf(
    table.labels === undefined && rest.length > 0
      ? { ...table, labels: first, lanes: rest }
      : table,
  );
};

const pickedInOrder = (roles: readonly SheetChartRole[], lanes: readonly number[]): ChartPicks => {
  const picks = new Map<SheetChartRole, number>();

  for (const [index, role] of roles.entries()) {
    const lane = lanes[index];

    if (lane === undefined) {
      break;
    }

    picks.set(role, lane);
  }
  return picks;
};

const bubblesOf = ({ frame, labels, dated, lanes }: ChartTable): SheetChartSeries[] => {
  const numbers = dated && labels !== undefined ? [labels, ...lanes] : lanes;

  return numbers.length < 2
    ? []
    : bubbleSeries(
        frame,
        pickedInOrder([SheetChartRole.X, SheetChartRole.Y, SheetChartRole.Size], numbers),
      );
};

const numberIn = (
  cells: CellStore,
  { frame }: ChartTable,
  lane: number | undefined,
  at: number,
): number | undefined => {
  if (lane === undefined) {
    return undefined;
  }

  const value = frame.byRow ? cells.get(lane, at) : cells.get(at, lane);

  return value.kind === CellValueKind.Number ? value.value : undefined;
};

const isWithin = (price: number | undefined, low: number, high: number): boolean =>
  price === undefined || (price >= low && price <= high);

const checkedEnd = ({ from, to }: ChartTable['frame']): number =>
  Math.min(to, from + CHECKED_ROWS - 1);

const priceShare = (cells: CellStore, table: ChartTable, picks: ChartPicks): number => {
  const { frame } = table;
  const end = checkedEnd(frame);
  let known = 0;
  let fitting = 0;

  for (let at = frame.from; at <= end; at += 1) {
    const high = numberIn(cells, table, picks.get(High), at);
    const low = numberIn(cells, table, picks.get(Low), at);

    if (high === undefined || low === undefined) {
      continue;
    }

    const holds =
      low <= high &&
      [Open, Close].every((role) =>
        isWithin(numberIn(cells, table, picks.get(role), at), low, high),
      );

    known += 1;
    fitting += holds ? 1 : 0;
  }
  return known === 0 ? 0 : fitting / known;
};

const priceFit = (
  cells: CellStore,
  table: ChartTable,
  order: readonly SheetChartRole[],
): PriceFit | undefined => {
  const starts = Math.min(table.lanes.length - order.length + 1, CHECKED_LANES);

  const fits = Array.from({ length: Math.max(starts, 0) }, (_, start): PriceFit => {
    const picks = pickedInOrder(order, table.lanes.slice(start, start + order.length));

    return { table, picks, share: priceShare(cells, table, picks) };
  });

  return maxBy(fits, ({ share }) => share);
};

const foundPrices = (
  cells: CellStore,
  tables: readonly (ChartTable | undefined)[],
): PriceFit | undefined => {
  for (const table of tables) {
    if (table === undefined || table.frame.to === table.frame.from) {
      continue;
    }

    for (const order of PRICE_ORDERS) {
      const fit = priceFit(cells, table, order);

      if (fit !== undefined && fit.share > MOST_ROWS) {
        return fit;
      }
    }
  }
  return undefined;
};

const laneHeight = (cells: CellStore, table: ChartTable, lane: number): number => {
  const end = checkedEnd(table.frame);
  let height = 0;

  for (let at = table.frame.from; at <= end; at += 1) {
    height = Math.max(height, numberIn(cells, table, lane, at) ?? 0);
  }
  return height;
};

const withVolume = (cells: CellStore, table: ChartTable, picks: ChartPicks): ChartPicks => {
  const taken = new Set(picks.values());
  const rest = table.lanes.filter((lane) => !taken.has(lane));
  const volume = maxBy(rest, (lane) => laneHeight(cells, table, lane));

  return volume === undefined ? picks : new Map([...picks, [Volume, volume]]);
};

const candlesOf = ({ sheet: { cells }, table, turned }: ChartSource): SheetChartSeries[] => {
  const tables = turned?.dated === true && !table.dated ? [turned, table] : [table, turned];
  const found = foundPrices(cells, tables);
  const order = PRICE_ORDERS.find((roles) => roles.length <= table.lanes.length);

  if (found === undefined && order === undefined) {
    return [];
  }

  const { frame, labels } = found?.table ?? table;
  const picks = found?.picks ?? pickedInOrder(order ?? [], table.lanes);

  return stockSeries(
    frame,
    withVolume(cells, found?.table ?? table, picks),
    labels === undefined ? undefined : laneValues(frame, labels),
  );
};

const bare = ({ name, categories, values }: SheetChartSeries): SheetChartSeries => ({
  name,
  categories,
  values,
});

const peakOf = (book: Workbook, home: Sheet, series: readonly SheetChartSeries[]): number => {
  let peak = 0;

  for (const { values } of series) {
    const place = chartPlace(book, home, values);

    if (place === undefined) {
      continue;
    }

    place.sheet.cells.forEachInRange(place.range, (_row, _col, value) => {
      if (value.kind !== CellValueKind.Number) {
        return;
      }

      peak = Math.max(peak, Math.abs(value.value));
    });
  }
  return peak;
};

const farApart = (left: number, right: number): boolean =>
  Math.min(left, right) > 0 && Math.max(left, right) / Math.min(left, right) >= APART;

const comboOf = (
  book: Workbook,
  home: Sheet,
  series: readonly SheetChartSeries[],
  stacking: SheetChartStacking,
): SheetChartSeries[] => {
  const line = series.at(-1);

  if (line === undefined || series.length < 2) {
    return [];
  }

  const columns = series.slice(0, -1);

  const apart =
    stacking === SheetChartStacking.Percent ||
    farApart(peakOf(book, home, columns), peakOf(book, home, [line]));

  return [
    ...columns.map((entry) => ({ ...bare(entry), mark: SheetChartMark.Column })),
    {
      ...bare(line),
      mark: SheetChartMark.Line,
      axis: apart ? SheetChartSeriesAxis.Secondary : undefined,
    },
  ];
};

const seriesIn = (form: SheetChartForm, source: ChartSource): SheetChartSeries[] => {
  const { book, sheet, table } = source;

  switch (form) {
    case SheetChartForm.Pie:
    case SheetChartForm.Doughnut:
      return seriesOf(table).slice(0, 1);
    case SheetChartForm.Scatter:
      return pairSeries(table);
    case SheetChartForm.Bubble:
      return bubblesOf(table);
    case SheetChartForm.Stock:
      return candlesOf(source);
    case SheetChartForm.Combo:
      return comboOf(book, sheet, seriesOf(table), SheetChartStacking.None);
    default:
      return seriesOf(table);
  }
};

const kindOf = (form: SheetChartForm): SheetChartKind =>
  form === SheetChartForm.Combo ? SheetChartKind.Column : form;

const holeOf = (form: SheetChartForm): number | undefined =>
  form === SheetChartForm.Doughnut ? DOUGHNUT_HOLE : undefined;

export const chartFormOf = ({ kind, series }: SheetChart): SheetChartForm =>
  MIXED_KINDS.has(kind) && series.some(({ mark, axis }) => mark !== undefined || axis !== undefined)
    ? SheetChartForm.Combo
    : kind;

const hasLegend = (form: SheetChartForm, series: readonly SheetChartSeries[]): boolean =>
  ROUND_KINDS.has(form) || (form !== SheetChartForm.Stock && series.length > 1);

const chartOf = (form: SheetChartForm, source: ChartSource): SheetChart | undefined => {
  const series = seriesIn(form, source);

  return series.length === 0
    ? undefined
    : {
        kind: kindOf(form),
        title: undefined,
        legend: hasLegend(form, series),
        stacking: SheetChartStacking.None,
        gaps: SheetChartGaps.Break,
        hole: holeOf(form),
        series,
      };
};

const chartOfData = (
  data: ChartData,
  form: SheetChartForm,
  direction?: boolean,
): SheetChart | undefined => {
  const table = chartTableOf(data, direction);

  if (table === undefined) {
    return undefined;
  }

  const turned = form === SheetChartForm.Stock ? chartTableOf(data, !table.frame.byRow) : undefined;

  return chartOf(form, { book: data.book, sheet: data.sheet, table, turned });
};

export const chartOfRange = (data: ChartData, form: SheetChartForm): SheetChart | undefined =>
  chartOfData(data, form);

const valuesOf = ({ series }: SheetChart): FormulaNode[] =>
  series.reduce<FormulaNode[]>((nodes, { values }) => {
    if (values !== undefined) {
      nodes.push(values);
    }
    return nodes;
  }, []);

const lanesOf = (
  book: Workbook,
  home: Sheet,
  anchor: ChartAnchor,
  chart: SheetChart,
): number[] | undefined => {
  const lanes: number[] = [];

  for (const node of valuesOf(chart)) {
    if (isLost(node)) {
      continue;
    }

    const lane = laneAt(anchor, chartPlace(book, home, node));

    if (lane === undefined) {
      return undefined;
    }

    lanes.push(lane);
  }
  return lanes;
};

const sourceOf = (book: Workbook, home: Sheet, chart: SheetChart): ChartSource | undefined => {
  const anchor = anchorOf(book, home, chart, valuesOf(chart));
  const lanes = anchor === undefined ? undefined : lanesOf(book, home, anchor, chart);

  if (anchor === undefined || lanes === undefined) {
    return undefined;
  }

  const { sheet, frame } = anchor;
  const labels = laneAt(anchor, chartPlace(book, home, chart.series[0]?.categories));
  const dated = labels !== undefined && isDatedLane(book, sheet, frame, labels);
  const across = chart.kind === SheetChartKind.Scatter && !dated ? labels : undefined;

  return {
    book,
    sheet,
    table: {
      frame,
      labels: across === undefined ? labels : undefined,
      dated,
      lanes: across === undefined ? lanes : [across, ...lanes],
    },
  };
};

const rangeAround = ({ sheet, frame }: ChartAnchor, held: readonly number[]): CellRange => {
  const { first, last } = lanesNear(sheet.cells, frame, held);

  const start = laneRange(
    { ...frame, from: Math.min(frame.from, frame.heading ?? frame.from) },
    first,
  );

  return frame.byRow ? { ...start, bottom: last } : { ...start, right: last };
};

const chartAround = (
  book: Workbook,
  home: Sheet,
  chart: SheetChart,
  form: SheetChartForm,
): SheetChart | undefined => {
  const nodes = roleNodes(chart);
  const anchor = anchorOf(book, home, chart, nodes);

  if (anchor === undefined) {
    return undefined;
  }

  const { sheet, frame } = anchor;
  const held = nodes.flatMap((node) => laneAt(anchor, chartPlace(book, home, node)) ?? []);

  return held.length === 0
    ? undefined
    : chartOfData({ book, sheet, range: rangeAround(anchor, held) }, form, frame.byRow);
};

const rebuilt = (
  book: Workbook,
  home: Sheet,
  chart: SheetChart,
  form: SheetChartForm,
): SheetChart | undefined => {
  const source = ROLE_FORMS.has(chart.kind) ? undefined : sourceOf(book, home, chart);
  const own = source === undefined ? undefined : chartOf(form, source);
  const next = own ?? chartAround(book, home, chart, form);

  return next === undefined ? undefined : { ...next, title: chart.title };
};

export const chartInForm = (
  book: Workbook,
  home: Sheet,
  chart: SheetChart,
  form: SheetChartForm,
): SheetChart | undefined => {
  if (ROLE_FORMS.has(form) || ROLE_FORMS.has(chart.kind)) {
    return rebuilt(book, home, chart, form);
  }

  const series =
    form === SheetChartForm.Combo
      ? comboOf(book, home, chart.series, chart.stacking)
      : chart.series.map(bare);

  return form === SheetChartForm.Combo && series.length === 0
    ? undefined
    : { ...chart, kind: kindOf(form), series };
};
