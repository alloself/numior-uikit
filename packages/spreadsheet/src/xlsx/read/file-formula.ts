import type { CellAddress } from '../../core/cell.types';
import { EN_FORMULAS } from '../../core/formula/locale';
import { parseFormula } from '../../core/formula/parser';
import { acrossSheets } from '../../core/formula/references';
import {
  FormulaNodeKind,
  FormulaReferenceKind,
  type FormulaNode,
  type FormulaParse,
  type SheetIndexOf,
} from '../../core/formula/formula.types';
import { foldFormula, operandsOf, withChildren } from '../../core/formula/walk';
import { SPILL_FUNCTION } from '../ooxml.types';

const FUTURE_PREFIXES = /_xl(?:fn|ws|pm)\./gu;

const spillOf = (node: FormulaNode): FormulaNode | undefined => {
  if (node.kind !== FormulaNodeKind.Call || node.name !== SPILL_FUNCTION) {
    return undefined;
  }

  const [cell, ...rest] = node.args;

  return cell?.kind === FormulaReferenceKind.Cell && !acrossSheets(cell) && rest.length === 0
    ? { ...cell, kind: FormulaReferenceKind.Spill }
    : undefined;
};

const withSpills = (ast: FormulaNode): FormulaNode =>
  foldFormula<FormulaNode>(
    ast,
    (node, parts) => spillOf(node) ?? withChildren(node, parts),
    operandsOf,
  );

export const parseFileFormula = (
  text: string,
  origin?: CellAddress,
  sheets?: SheetIndexOf,
): FormulaParse => {
  const parsed = parseFormula(text.replaceAll(FUTURE_PREFIXES, ''), EN_FORMULAS, origin, {
    sheets,
  });

  return parsed.ok && text.includes(SPILL_FUNCTION)
    ? { ok: true, ast: withSpills(parsed.ast) }
    : parsed;
};
