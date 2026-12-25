import type { CellRange } from '../cell.types';
import { FormulaReferenceKind, type FormulaNode } from '../formula/formula.types';
import { placedRange } from '../formula/placed-range';
import type { Sheet, Workbook } from '../workbook';

export interface ChartPlace {
  readonly sheet: Sheet;
  readonly range: CellRange;
}

export const chartPlace = (
  book: Workbook,
  home: Sheet,
  node: FormulaNode | string | undefined,
): ChartPlace | undefined => {
  if (node === undefined || typeof node === 'string') {
    return undefined;
  }

  const target =
    node.kind === FormulaReferenceKind.Name ? book.names.resolve(node.name, home)?.ast : node;

  const placed = target === undefined ? undefined : placedRange(target);
  const sheet = placed?.sheet === undefined ? home : book.sheet(placed.sheet);

  return placed === undefined || placed.book !== undefined || sheet === undefined
    ? undefined
    : { sheet, range: placed.range };
};
