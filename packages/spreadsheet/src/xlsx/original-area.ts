import { cellIndex } from '../core/address';
import type { Calculator } from '../core/calc/calculator';
import type { CellRange, CellValue } from '../core/cell.types';
import { sameValue } from '../core/values';
import type { Sheet, Workbook } from '../core/workbook';

export interface OriginalArea {
  readonly range: CellRange;
  readonly values: ReadonlyMap<number, CellValue>;
}

export const areaOf = (sheet: Sheet, range: CellRange): OriginalArea => {
  const values = new Map<number, CellValue>();

  sheet.cells.forEachInRange(range, (row, col, value) => {
    values.set(cellIndex(row, col), value);
  });

  return { range, values };
};

const holdsSame = (
  sheet: Sheet,
  calculator: Calculator,
  { range, values }: OriginalArea,
): boolean => {
  let same = 0;
  let count = 0;

  sheet.cells.forEachInRange(range, (row, col, value) => {
    const original = values.get(cellIndex(row, col));

    count += 1;

    if (
      original === undefined ||
      !sameValue(original, value) ||
      calculator.formulaAt(sheet, row, col) !== undefined
    ) {
      return;
    }

    same += 1;
  });

  return same === count && count === values.size;
};

export const isIntact = (
  book: Workbook,
  sheet: Sheet,
  calculator: Calculator,
  area: OriginalArea,
): boolean => !book.addresses.movedOn(sheet.key) && holdsSame(sheet, calculator, area);
