import { LineAxis, type CellAddress, type CellRange } from '../cell.types';
import { shiftSpan, type LineChange } from '../formula/rewrite';
import { limitOf } from '../lines';

export const shiftRange = (range: CellRange, change: LineChange): CellRange | undefined => {
  const rows = change.axis === LineAxis.Rows;
  const span = shiftSpan(rows ? [range.top, range.bottom] : [range.left, range.right], change);

  if (span === undefined) {
    return undefined;
  }
  return rows
    ? { ...range, top: span[0], bottom: span[1] }
    : { ...range, left: span[0], right: span[1] };
};

export const shiftRanges = (ranges: readonly CellRange[], change: LineChange): CellRange[] =>
  ranges.reduce<CellRange[]>((kept, range) => {
    const moved = shiftRange(range, change);

    if (moved !== undefined) {
      kept.push(moved);
    }
    return kept;
  }, []);

const single = (range: CellRange): boolean =>
  range.top === range.bottom && range.left === range.right;

const shiftMerge = (merge: CellRange, change: LineChange): CellRange | undefined => {
  const moved = shiftRange(merge, change);
  const edge = limitOf(change.axis) - 1;

  if (moved === undefined) {
    return undefined;
  }
  return change.axis === LineAxis.Rows
    ? { ...moved, bottom: merge.bottom === edge ? edge : moved.bottom }
    : { ...moved, right: merge.right === edge ? edge : moved.right };
};

export const shiftMergeRanges = (merges: readonly CellRange[], change: LineChange): CellRange[] =>
  merges.reduce<CellRange[]>((kept, merge) => {
    const moved = shiftMerge(merge, change);

    if (moved !== undefined) {
      kept.push(moved);
    }
    return kept;
  }, []);

export const shiftMerges = (merges: readonly CellRange[], change: LineChange): CellRange[] =>
  shiftMergeRanges(merges, change).filter((merge) => !single(merge));

const previousLine = (line: number, change: LineChange): number => {
  if (change.count > 0) {
    return line >= change.at + change.count ? line - change.count : line;
  }
  return line >= change.at ? line - change.count : line;
};

export const survivorOf = (anchor: CellAddress, change: LineChange): CellAddress =>
  change.axis === LineAxis.Rows
    ? { row: previousLine(anchor.row, change), col: anchor.col }
    : { row: anchor.row, col: previousLine(anchor.col, change) };
