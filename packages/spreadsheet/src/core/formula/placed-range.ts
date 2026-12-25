import { MAX_COLS, MAX_ROWS, rangeOf } from '../address';
import type { CellRange } from '../cell.types';
import { FormulaReferenceKind, type FormulaNode } from './formula.types';
import { acrossSheets } from './references';

export interface PlacedRange {
  readonly book: number | undefined;
  readonly sheet: string | undefined;
  readonly range: CellRange;
}

export const placedRange = (node: FormulaNode): PlacedRange | undefined => {
  if (acrossSheets(node)) {
    return undefined;
  }
  switch (node.kind) {
    case FormulaReferenceKind.Cell: {
      return { book: node.book, sheet: node.sheet, range: rangeOf(node.ref, node.ref) };
    }
    case FormulaReferenceKind.Range: {
      return { book: node.book, sheet: node.sheet, range: rangeOf(node.from, node.to) };
    }
    case FormulaReferenceKind.Columns: {
      return {
        book: node.book,
        sheet: node.sheet,
        range: rangeOf({ row: 0, col: node.from.index }, { row: MAX_ROWS - 1, col: node.to.index }),
      };
    }
    case FormulaReferenceKind.Rows: {
      return {
        book: node.book,
        sheet: node.sheet,
        range: rangeOf({ row: node.from.index, col: 0 }, { row: node.to.index, col: MAX_COLS - 1 }),
      };
    }
    default: {
      return undefined;
    }
  }
};
