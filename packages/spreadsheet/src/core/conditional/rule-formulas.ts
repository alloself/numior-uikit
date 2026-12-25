import { FormulaNodeKind, type FormulaNode } from '../formula/formula.types';
import { acrossSheets, formulaReferences } from '../formula/references';
import { findNode } from '../formula/walk';
import { ConditionalRuleKind, type ConditionalRule, type Threshold } from './conditional.types';

const DAMAGING: ReadonlySet<FormulaNode['kind']> = new Set([
  FormulaNodeKind.Array,
  FormulaNodeKind.Areas,
  FormulaNodeKind.Union,
  FormulaNodeKind.Structured,
]);

const thresholdFormulas = (thresholds: readonly Threshold[]): readonly FormulaNode[] =>
  thresholds.reduce<FormulaNode[]>((formulas, threshold) => {
    if ('value' in threshold) {
      formulas.push(threshold.value);
    }
    return formulas;
  }, []);

const ruleFormulas = (rule: ConditionalRule): readonly FormulaNode[] => {
  switch (rule.kind) {
    case ConditionalRuleKind.CellIs:
      return rule.formulas;
    case ConditionalRuleKind.Expression:
      return [rule.formula];
    case ConditionalRuleKind.ColorScale:
      return thresholdFormulas(rule.stops.map(({ threshold }) => threshold));
    case ConditionalRuleKind.DataBar:
      return thresholdFormulas([rule.min, rule.max]);
    case ConditionalRuleKind.IconSet:
      return thresholdFormulas(rule.thresholds);
    case ConditionalRuleKind.Foreign:
      return rule.formulas ?? [];
    default:
      return [];
  }
};

const damagesFile = (ast: FormulaNode): boolean =>
  findNode(ast, (node) => DAMAGING.has(node.kind)) !== undefined;

export const takenInRule = (ast: FormulaNode): boolean =>
  !damagesFile(ast) &&
  !formulaReferences(ast).some(
    (reference) => acrossSheets(reference) || reference.book !== undefined,
  );

export const ruleDamagesFile = (rule: ConditionalRule): boolean =>
  ruleFormulas(rule).some(damagesFile);

export const ruleSpills = (rule: ConditionalRule): boolean =>
  ruleFormulas(rule).some(
    (ast) => findNode(ast, ({ kind }) => kind === FormulaNodeKind.Spill) !== undefined,
  );
