import { MAX_COLS, MAX_ROWS, containsCell } from '../address';
import type { Calculator } from '../calc/calculator';
import type { CellContent } from '../calc/calc.types';
import { CellInputKind, type CellRange } from '../cell.types';
import type { Sheet, Workbook } from '../workbook';
import type { CellEdit } from './step.types';

export const WHOLE_SHEET: CellRange = {
  top: 0,
  left: 0,
  bottom: MAX_ROWS - 1,
  right: MAX_COLS - 1,
};

export const cellKey = (row: number, col: number): number => row * MAX_COLS + col;

export const forEachContentIn = (
  book: Workbook,
  calculator: Calculator,
  sheet: Sheet,
  range: CellRange,
  visit: (cell: CellEdit) => void,
): void => {
  const { cells, formats, decorations } = sheet;

  const seen = (row: number, col: number, content: CellContent): void => {
    const format = formats.get(row, col);
    const decoration = decorations.get(row, col);

    if (content.kind === CellInputKind.Empty && format === 0 && decoration === 0) {
      return;
    }

    visit({
      row,
      col,
      content,
      format: book.formats.code(format),
      decoration: decoration === 0 ? undefined : book.decorations.get(decoration),
    });
  };

  cells.forEachInRange(range, (row, col, value) => {
    seen(row, col, calculator.contentOf(sheet, row, col, value));
  });

  formats.forEachInRange(range, (row, col) => {
    if (cells.has(row, col)) {
      return;
    }

    seen(row, col, calculator.contentAt(sheet, row, col));
  });

  decorations.forEachInRange(range, (row, col) => {
    if (cells.has(row, col) || formats.get(row, col) !== 0) {
      return;
    }

    seen(row, col, calculator.contentAt(sheet, row, col));
  });

  calculator.forEachFormula((owner, row, col) => {
    const listed =
      owner !== sheet ||
      !containsCell(range, row, col) ||
      cells.has(row, col) ||
      formats.get(row, col) !== 0 ||
      decorations.get(row, col) !== 0;

    if (listed) {
      return;
    }

    seen(row, col, calculator.contentAt(sheet, row, col));
  });
};

export const cellContentsIn = (
  book: Workbook,
  calculator: Calculator,
  sheet: Sheet,
  range: CellRange,
): Map<number, CellEdit> => {
  const found = new Map<number, CellEdit>();

  forEachContentIn(book, calculator, sheet, range, (cell) => {
    found.set(cellKey(cell.row, cell.col), cell);
  });

  return found;
};
