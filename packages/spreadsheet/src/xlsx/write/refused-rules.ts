import { ruleDamagesFile, ruleSpills } from '../../core/conditional/rule-formulas';
import type { ConditionalFormat, ConditionalRule } from '../../core/conditional/conditional.types';

export const formatsForExcel = (
  formats: readonly ConditionalFormat[],
): readonly ConditionalFormat[] =>
  formats.reduce<ConditionalFormat[]>((kept, format) => {
    const rules = format.rules.filter(({ rule }) => !ruleDamagesFile(rule));

    if (rules.length > 0) {
      kept.push({ ...format, rules });
    }
    return kept;
  }, []);

const someRule = (
  formats: readonly ConditionalFormat[],
  test: (rule: ConditionalRule) => boolean,
): boolean => formats.some((format) => format.rules.some(({ rule }) => test(rule)));

export const losesRules = (formats: readonly ConditionalFormat[]): boolean =>
  someRule(formats, ruleDamagesFile);

export const rulesAsRead = (
  read: readonly ConditionalFormat[] | undefined,
  formats: readonly ConditionalFormat[],
): boolean =>
  read === formats && !someRule(formats, (rule) => ruleDamagesFile(rule) || ruleSpills(rule));
