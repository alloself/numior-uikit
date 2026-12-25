import { max, min } from 'lodash-es';
import { MAX_COLS, MAX_ROWS } from '../address';
import type { CellStore } from '../cell-store';
import { CellValueKind, type CellRange, type CellRef } from '../cell.types';
import { isCalendarCode } from '../format/format-code';
import { FormulaReferenceKind, type FormulaNode } from '../formula/formula.types';
import { formatIdAt } from '../steps/restyle';
import type { Sheet, Workbook } from '../workbook';

export interface ChartData {
  readonly book: Workbook;
  readonly sheet: Sheet;
  readonly range: CellRange;
}

export interface ChartFrame {
  readonly sheet: string;
  readonly byRow: boolean;
  readonly from: number;
  readonly to: number;
  readonly heading: number | undefined;
}

export interface ChartTable {
  readonly frame: ChartFrame;
  readonly labels: number | undefined;
  readonly dated: boolean;
  readonly lanes: readonly number[];
}

interface Corner {
  readonly top: number;
  readonly left: number;
}

interface NumberLanes {
  readonly plain: readonly number[];
  readonly dated: readonly number[];
}

export interface LanesNear {
  readonly first: number;
  readonly last: number;
  readonly numbers: readonly number[];
}

type CellTest = (row: number, col: number) => boolean;

const SAMPLE = 1000;

const absolute = (row: number, col: number): CellRef => ({
  row,
  col,
  rowAbsolute: true,
  colAbsolute: true,
});

const cellNode = (sheet: string, row: number, col: number): FormulaNode => ({
  kind: FormulaReferenceKind.Cell,
  sheet,
  ref: absolute(row, col),
});

const rangeNode = (sheet: string, range: CellRange): FormulaNode => ({
  kind: FormulaReferenceKind.Range,
  sheet,
  from: absolute(range.top, range.left),
  to: absolute(range.bottom, range.right),
});

const byDate = (book: Workbook, sheet: Sheet): CellTest => {
  const known = new Map<number, boolean>();

  return (row, col) => {
    const id = formatIdAt(sheet, row, col);
    const dated = known.get(id) ?? isCalendarCode(book.formats.code(id));

    known.set(id, dated);
    return dated;
  };
};

const cornerOf = (cells: CellStore, range: CellRange, skipped: CellTest): Corner | undefined => {
  let top = Number.POSITIVE_INFINITY;
  let left = Number.POSITIVE_INFINITY;

  cells.forEachInRange(range, (row, col, value) => {
    if (value.kind !== CellValueKind.Number || skipped(row, col)) {
      return;
    }

    top = Math.min(top, row);
    left = Math.min(left, col);
  });

  return top === Number.POSITIVE_INFINITY ? undefined : { top, left };
};

export const laneRange = ({ byRow, from, to }: ChartFrame, lane: number): CellRange =>
  byRow
    ? { top: lane, bottom: lane, left: from, right: to }
    : { top: from, bottom: to, left: lane, right: lane };

export const laneValues = (frame: ChartFrame, lane: number): FormulaNode =>
  rangeNode(frame.sheet, laneRange(frame, lane));

export const laneName = (
  { sheet, byRow, heading }: ChartFrame,
  lane: number,
): FormulaNode | undefined => {
  if (heading === undefined) {
    return undefined;
  }
  return byRow ? cellNode(sheet, lane, heading) : cellNode(sheet, heading, lane);
};

const ascending = (lanes: ReadonlySet<number>): number[] =>
  [...lanes].toSorted((left, right) => left - right);

const numberLanes = (
  cells: CellStore,
  range: CellRange,
  byRow: boolean,
  isDate: CellTest,
): NumberLanes => {
  const plain = new Set<number>();
  const dated = new Set<number>();

  cells.forEachInRange(range, (row, col, value) => {
    const lane = byRow ? row : col;

    if (value.kind !== CellValueKind.Number || plain.has(lane)) {
      return;
    }
    if (isDate(row, col)) {
      dated.add(lane);
      return;
    }

    plain.add(lane);
    dated.delete(lane);
  });

  return { plain: ascending(plain), dated: ascending(dated) };
};

export const lanesNear = (
  cells: CellStore,
  { byRow, from, to, heading = from }: ChartFrame,
  held: readonly number[],
): LanesNear => {
  const start = Math.min(from, heading);
  const end = Math.min(to, start + SAMPLE);
  const filled = new Set<number>();
  const numbers = new Set<number>(held);

  const strip = byRow
    ? { top: 0, bottom: MAX_ROWS - 1, left: start, right: end }
    : { top: start, bottom: end, left: 0, right: MAX_COLS - 1 };

  cells.forEachInRange(strip, (row, col, value) => {
    const [lane, at] = byRow ? [row, col] : [col, row];

    filled.add(lane);

    if (value.kind !== CellValueKind.Number || at < from) {
      return;
    }

    numbers.add(lane);
  });

  let first = min(held) ?? 0;
  let last = max(held) ?? 0;

  while (filled.has(first - 1)) {
    first -= 1;
  }
  while (filled.has(last + 1)) {
    last += 1;
  }
  return {
    first,
    last,
    numbers: ascending(numbers).filter((lane) => lane >= first && lane <= last),
  };
};

const cellAt = (byRow: boolean, lane: number, at: number): readonly [row: number, col: number] =>
  byRow ? [lane, at] : [at, lane];

export const isDatedLane = (
  book: Workbook,
  sheet: Sheet,
  { byRow, from }: ChartFrame,
  lane: number,
): boolean => byDate(book, sheet)(...cellAt(byRow, lane, from));

const firstDated = (
  { sheet: { cells } }: ChartData,
  isDate: CellTest,
  first: number,
  place: { readonly byRow: boolean; readonly lane: number; readonly least: number },
): number => {
  let from = first;

  while (from > place.least) {
    const [row, col] = cellAt(place.byRow, place.lane, from - 1);

    if (cells.get(row, col).kind !== CellValueKind.Number || !isDate(row, col)) {
      return from;
    }

    from -= 1;
  }
  return from;
};

const isCounter = (cells: CellStore, { byRow, from, to }: ChartFrame, lane: number): boolean => {
  const end = Math.min(to, from + SAMPLE);
  const first = cells.get(...cellAt(byRow, lane, from));

  if (first.kind !== CellValueKind.Number || end === from) {
    return false;
  }

  for (let at = from + 1; at <= end; at += 1) {
    const value = cells.get(...cellAt(byRow, lane, at));

    if (value.kind !== CellValueKind.Number || value.value !== first.value + at - from) {
      return false;
    }
  }
  return true;
};

const withoutCounters = (
  cells: CellStore,
  frame: ChartFrame,
  lanes: readonly number[],
  labels: number,
): readonly number[] => {
  const rest = lanes.filter((lane) => lane > labels || !isCounter(cells, frame, lane));

  return rest.length === 0 ? lanes : rest;
};

export const chartTableOf = (data: ChartData, direction?: boolean): ChartTable | undefined => {
  const { book, sheet, range } = data;
  const isDate = byDate(book, sheet);
  const numbers = cornerOf(sheet.cells, range, isDate);
  const corner = numbers ?? cornerOf(sheet.cells, range, () => false);

  if (corner === undefined) {
    return undefined;
  }

  const byRow = direction ?? range.bottom - corner.top < range.right - corner.left;
  const { plain, dated } = numberLanes(sheet.cells, { ...range, ...corner }, byRow, isDate);

  const [lane, leastLane, first, least] = byRow
    ? [corner.top, range.top, corner.left, range.left]
    : [corner.left, range.left, corner.top, range.top];

  const inner = numbers === undefined ? undefined : dated[0];
  const labels = lane > leastLane ? lane - 1 : inner;

  const from =
    labels === undefined || numbers === undefined
      ? first
      : firstDated(data, isDate, first, { byRow, lane: labels, least });

  const frame: ChartFrame = {
    sheet: sheet.name,
    byRow,
    from,
    to: byRow ? range.right : range.bottom,
    heading: from > least ? from - 1 : undefined,
  };

  const lanes = numbers === undefined ? dated : plain;

  return {
    frame,
    labels,
    dated: labels !== undefined && isDate(...cellAt(byRow, labels, from)),
    lanes: labels === undefined ? lanes : withoutCounters(sheet.cells, frame, lanes, labels),
  };
};
