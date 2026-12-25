import { containsCell, formatRange, rangesMeet } from '../address';
import type { CellRange } from '../cell.types';
import { layoutDelta } from '../layout/merge-layout';
import type { Sheet } from '../workbook';
import {
  StepKind,
  type CellEdit,
  type CellsStep,
  type MergedCells,
  type WorkbookStep,
} from './step.types';

export const rangeHolds = (outer: CellRange, inner: CellRange): boolean =>
  inner.top >= outer.top &&
  inner.bottom <= outer.bottom &&
  inner.left >= outer.left &&
  inner.right <= outer.right;

export const shiftedRange = (range: CellRange, rows: number, cols: number): CellRange => ({
  top: range.top + rows,
  left: range.left + cols,
  bottom: range.bottom + rows,
  right: range.right + cols,
});

export const mergesMeeting = (sheet: Sheet, area: CellRange): CellRange[] =>
  sheet.layout.merges.filter((merge) => rangesMeet(merge, area));

const covers = (merge: CellRange, row: number, col: number): boolean =>
  containsCell(merge, row, col) && (row !== merge.top || col !== merge.left);

export const outsideCovered = <E extends Pick<CellEdit, 'row' | 'col'>>(
  merges: readonly CellRange[],
  edits: readonly E[],
): readonly E[] =>
  merges.length === 0
    ? edits
    : edits.filter((edit) => !merges.some((merge) => covers(merge, edit.row, edit.col)));

export const insideMerged = (
  sheet: Sheet,
  merged: MergedCells | undefined,
  edits: readonly CellEdit[],
): readonly CellEdit[] => {
  if (merged === undefined || merged.undone === true) {
    return edits;
  }

  const standing = new Set(sheet.layout.merges.map(formatRange));
  const lost = merged.ranges.filter((range) => !standing.has(formatRange(range)));

  return lost.length === 0
    ? edits
    : edits.filter((edit) => !lost.some((range) => containsCell(range, edit.row, edit.col)));
};

export const mergedBack = (merged: MergedCells | undefined): Pick<CellsStep, 'merged'> => {
  if (merged === undefined) {
    return {};
  }

  const { ranges, undone } = merged;

  return { merged: undone === true ? { ranges } : { ranges, undone: true } };
};

export const mergesStep = (
  sheet: Sheet,
  merges: readonly CellRange[],
): WorkbookStep | undefined => {
  const delta = layoutDelta(sheet.layout, { ...sheet.layout, merges });

  return delta === undefined
    ? undefined
    : { kind: StepKind.SetLayout, sheet: sheet.name, ...delta };
};

export const mergesApartStep = (sheet: Sheet, area: CellRange): WorkbookStep | undefined => {
  const met = mergesMeeting(sheet, area);

  return met.length === 0
    ? undefined
    : mergesStep(
        sheet,
        sheet.layout.merges.filter((merge) => !met.includes(merge)),
      );
};

export const batched = (steps: readonly WorkbookStep[]): WorkbookStep | undefined => {
  const [only] = steps;

  if (only === undefined) {
    return undefined;
  }
  return steps.length === 1 ? only : { kind: StepKind.Batch, steps };
};
