import { MAX_COLS, MAX_ROWS } from '../address';
import { currentRegion } from '../cell-region';
import type { CellStore } from '../cell-store';
import { CellValueKind, type CellAddress, type CellRange } from '../cell.types';
import type { SheetLayout } from '../layout/layout.types';
import { randomTag } from '../random-tag';
import { onTop } from './drawing-layers';
import {
  DrawingAnchorKind,
  DrawingPlacement,
  type DrawingAnchor,
  type SheetDrawing,
} from './drawing.types';

const CHART_ROWS = 15;

const CHART_COLS = 8;

const LEAST_ROWS = 6;

const LEAST_COLS = 3;

const TAG_LENGTH = 8;

const filledPart = (cells: CellStore, range: CellRange): CellRange | undefined => {
  let filled: CellRange | undefined;

  cells.forEachInRange(range, (row, col, value) => {
    if (value.kind === CellValueKind.Empty) {
      return;
    }

    filled = {
      top: Math.min(filled?.top ?? row, row),
      left: Math.min(filled?.left ?? col, col),
      bottom: Math.max(filled?.bottom ?? row, row),
      right: Math.max(filled?.right ?? col, col),
    };
  });

  return filled;
};

export const chartDataRange = (cells: CellStore, selected: CellRange): CellRange | undefined =>
  filledPart(
    cells,
    selected.top === selected.bottom && selected.left === selected.right
      ? currentRegion(cells, selected.top, selected.left)
      : selected,
  );

const spanTo = (end: number | undefined, start: number, least: number, most: number): number =>
  end === undefined ? most : Math.min(Math.max(end - start, least), most);

export const chartAnchorAt = (row: number, col: number, end?: CellAddress): DrawingAnchor => {
  const top = Math.min(row, MAX_ROWS - CHART_ROWS - 1);
  const left = Math.min(col, MAX_COLS - CHART_COLS - 1);

  return {
    kind: DrawingAnchorKind.Cells,
    placement: DrawingPlacement.TwoCell,
    from: { row: top, col: left, dx: 0, dy: 0 },
    to: {
      row: top + spanTo(end?.row, top, LEAST_ROWS, CHART_ROWS),
      col: left + spanTo(end?.col, left, LEAST_COLS, CHART_COLS),
      dx: 0,
      dy: 0,
    },
  };
};

export const freshDrawingId = (layout: SheetLayout): string => {
  const taken = new Set(layout.drawings.map((drawing) => drawing.id));
  const number = String(layout.drawings.length + 1);
  let id = `new-${number}-${randomTag(TAG_LENGTH)}`;

  while (taken.has(id)) {
    id = `new-${number}-${randomTag(TAG_LENGTH)}`;
  }
  return id;
};

export const insertDrawing = (layout: SheetLayout, drawing: SheetDrawing): SheetLayout => ({
  ...layout,
  drawings: [...layout.drawings, onTop(layout.drawings, drawing)],
});
