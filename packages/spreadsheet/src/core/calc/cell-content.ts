import { CellInputKind } from '../cell.types';
import type { FormulaNode } from '../formula/formula.types';
import type { CellContent, ValueRows } from './calc.types';

export const formulaContent = (ast: FormulaNode, kept?: ValueRows): CellContent =>
  kept === undefined ? { kind: 'formula', ast } : { kind: 'formula', ast, kept };

export const isArray = (rows: ValueRows): boolean => rows.length > 1 || (rows[0]?.length ?? 0) > 1;

export const computedContent = (content: CellContent): CellContent =>
  content.kind === CellInputKind.Formula ? formulaContent(content.ast) : content;
