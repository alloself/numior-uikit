import type { Calculator } from '../calc/calculator';
import { formulaContent } from '../calc/cell-content';
import type { FormulaNode } from '../formula/formula.types';
import type { DefinedName, Sheet, Workbook } from '../workbook';

interface ReadingCell {
  readonly sheet: Sheet;
  readonly row: number;
  readonly col: number;
}

export interface SheetReaders {
  readonly cells: readonly ReadingCell[];
  readonly names: readonly DefinedName[];
}

export interface ReaderBook {
  readonly find: (reads: (ast: FormulaNode) => boolean) => SheetReaders;
  readonly refresh: (readers: SheetReaders) => void;
}

export const NO_READERS: SheetReaders = { cells: [], names: [] };

export const createReaderBook = (book: Workbook, calculator: Calculator): ReaderBook => ({
  find: (reads) => {
    const cells: ReadingCell[] = [];
    const names: DefinedName[] = [];

    calculator.forEachFormula((sheet, row, col, ast) => {
      if (!reads(ast)) {
        return;
      }

      cells.push({ sheet, row, col });
    });

    book.names.forEach((defined) => {
      if (!reads(defined.ast)) {
        return;
      }

      names.push(defined);
    });

    return { cells, names };
  },
  refresh: ({ cells, names }) => {
    cells.forEach(({ sheet, row, col }) => {
      const formula = calculator.formulaAt(sheet, row, col);

      if (formula === undefined) {
        return;
      }

      calculator.setContent(
        sheet,
        row,
        col,
        formulaContent(formula.ast, calculator.keptAt(sheet, row, col)),
      );
    });

    names.forEach(({ name, scope }) => {
      const defined = book.names.get(name, scope);

      if (defined === undefined) {
        return;
      }

      calculator.setName(name, scope, defined.ast);
    });
  },
});
