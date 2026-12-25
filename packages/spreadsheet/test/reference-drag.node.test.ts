import { describe, expect, it } from 'vite-plus/test';
import {
  createWorkbook,
  formatRange,
  lineLayoutsOf,
  parseRange,
  type LineLayout,
} from '../src/core';
import { sheetCells, type SheetCells } from '../src';
import { draggedRange } from '../src/sheet/reference-drag';
import { FrameGrip } from '../src/sheet/sheet.types';

const HIDDEN: LineLayout = {
  size: undefined,
  custom: false,
  hidden: true,
  level: 0,
  collapsed: false,
  style: undefined,
  extra: [],
};

const hiding = (...rows: readonly number[]): SheetCells => {
  const book = createWorkbook();
  const sheet = book.addSheet('Plan');

  sheet.layout = { ...sheet.layout, rows: lineLayoutsOf(rows.map((row) => [row - 1, HIDDEN])) };

  return sheetCells({ book, sheet });
};

const dragged = (
  cells: SheetCells,
  address: string,
  grip: FrameGrip,
  [down, across]: readonly [number, number],
): string => {
  const range = parseRange(address);

  if (range === undefined) {
    throw new Error(`${address} is not a range`);
  }

  const origin = cells.tableRangeOf(range);
  const byTop = [FrameGrip.Top, FrameGrip.TopStart, FrameGrip.TopEnd].some((top) => top === grip);
  const byStart = grip === FrameGrip.TopStart || grip === FrameGrip.BottomStart;

  const grab = {
    row: byTop ? origin.from.row : origin.to.row,
    col: byStart ? origin.from.col : origin.to.col,
  };

  return formatRange(
    draggedRange(
      { grip, range, origin, grab },
      { row: grab.row + down, col: grab.col + across },
      cells,
    ),
  );
};

describe('dragging the frame of a reference', () => {
  it.each([
    ['one column on', [0, 1], 'B2:B100'],
    ['nowhere', [0, 0], 'A2:A100'],
    ['one row down', [1, 0], 'A3:A101'],
    ['to the first row', [-1, 0], 'A1:A99'],
  ] as const)('moves the whole reference with its hidden rows %s', (_name, by, moved) => {
    const cells = hiding(99, 100, 101, 102);

    expect(dragged(cells, 'A2:A100', FrameGrip.Top, by)).toBe(moved);
  });

  it.each([
    [FrameGrip.BottomEnd, [0, 1], 'A2:B100'],
    [FrameGrip.BottomEnd, [0, 0], 'A2:A100'],
    [FrameGrip.BottomEnd, [-1, 0], 'A2:A97'],
    [FrameGrip.TopEnd, [1, 1], 'A3:B100'],
    [FrameGrip.TopStart, [1, 0], 'A3:A100'],
    [FrameGrip.BottomStart, [1, 1], 'A2:B103'],
  ] as const)('keeps the hidden rows of the edges the grip %s leaves', (grip, by, resized) => {
    const cells = hiding(99, 100, 101, 102);

    expect(dragged(cells, 'A2:A100', grip, by)).toBe(resized);
  });
});
