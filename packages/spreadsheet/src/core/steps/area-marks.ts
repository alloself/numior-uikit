import { containsCell } from '../address';
import type { CellRange } from '../cell.types';
import { cellKey } from './contents';

export interface AreaMarks {
  readonly add: (row: number, col: number) => void;
  readonly has: (row: number, col: number) => boolean;
}

const GRID_LIMIT = 2 ** 24;

const NO_MARKS: AreaMarks = { add: () => undefined, has: () => false };

const gridMarks = (area: CellRange, width: number, size: number): AreaMarks => {
  const marks = new Uint8Array(size);
  const slotOf = (row: number, col: number): number => (row - area.top) * width + col - area.left;

  return {
    add: (row, col) => {
      marks[slotOf(row, col)] = 1;
    },
    has: (row, col) => marks[slotOf(row, col)] === 1,
  };
};

const sparseMarks = (): AreaMarks => {
  const marks = new Set<number>();

  return {
    add: (row, col) => {
      marks.add(cellKey(row, col));
    },
    has: (row, col) => marks.has(cellKey(row, col)),
  };
};

export const createAreaMarks = (area: CellRange | undefined): AreaMarks => {
  if (area === undefined || area.right < area.left || area.bottom < area.top) {
    return NO_MARKS;
  }

  const width = area.right - area.left + 1;
  const size = width * (area.bottom - area.top + 1);
  const marks = size > GRID_LIMIT ? sparseMarks() : gridMarks(area, width, size);

  return {
    add: (row, col) => {
      if (!containsCell(area, row, col)) {
        return;
      }

      marks.add(row, col);
    },
    has: (row, col) => containsCell(area, row, col) && marks.has(row, col),
  };
};
