import type { NuiTableCellPosition, NuiTableRange } from '@numior/table';
import { MAX_COLS, MAX_ROWS } from '../core/address';
import type { CellRange } from '../core/cell.types';
import { FrameGrip, type SheetCells } from './sheet.types';

export interface ReferenceDrag {
  readonly grip: FrameGrip;
  readonly range: CellRange;
  readonly origin: NuiTableRange;
  readonly grab: NuiTableCellPosition;
}

const CORNERS = new Set<FrameGrip>([
  FrameGrip.TopStart,
  FrameGrip.TopEnd,
  FrameGrip.BottomStart,
  FrameGrip.BottomEnd,
]);

const clampShift = (shift: number, low: number, high: number, last: number): number =>
  Math.min(Math.max(shift, -low), last - high);

const movedRange = (
  { range, grab }: ReferenceDrag,
  cell: NuiTableCellPosition,
  cells: SheetCells,
): CellRange => {
  const rows = clampShift(
    cells.rowAt(cell.row) - cells.rowAt(grab.row),
    range.top,
    range.bottom,
    MAX_ROWS - 1,
  );

  const cols = clampShift(
    cells.colAt(cell.col) - cells.colAt(grab.col),
    range.left,
    range.right,
    MAX_COLS - 1,
  );

  return {
    top: range.top + rows,
    left: range.left + cols,
    bottom: range.bottom + rows,
    right: range.right + cols,
  };
};

const fixedCorner = ({ grip, origin }: ReferenceDrag): NuiTableCellPosition => {
  switch (grip) {
    case FrameGrip.TopStart: {
      return origin.to;
    }
    case FrameGrip.TopEnd: {
      return { row: origin.to.row, col: origin.from.col };
    }
    case FrameGrip.BottomStart: {
      return { row: origin.from.row, col: origin.to.col };
    }
    default: {
      return origin.from;
    }
  }
};

const resizedRange = (
  drag: ReferenceDrag,
  cell: NuiTableCellPosition,
  cells: SheetCells,
): CellRange => {
  const { range, origin } = drag;
  const fixed = fixedCorner(drag);
  const shown = cells.rangeOf({ from: fixed, to: cell });

  return {
    top: Math.min(fixed.row, cell.row) === origin.from.row ? range.top : shown.top,
    left: Math.min(fixed.col, cell.col) === origin.from.col ? range.left : shown.left,
    bottom: Math.max(fixed.row, cell.row) === origin.to.row ? range.bottom : shown.bottom,
    right: Math.max(fixed.col, cell.col) === origin.to.col ? range.right : shown.right,
  };
};

export const draggedRange = (
  drag: ReferenceDrag,
  cell: NuiTableCellPosition,
  cells: SheetCells,
): CellRange =>
  CORNERS.has(drag.grip) ? resizedRange(drag, cell, cells) : movedRange(drag, cell, cells);
