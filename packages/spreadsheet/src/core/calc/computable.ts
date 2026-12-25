import { FormulaNodeKind, FormulaReferenceKind, type FormulaNode } from '../formula/formula.types';
import { formulaReferences, type FormulaReference } from '../formula/references';
import { findNode } from '../formula/walk';
import { localSheet, type DefinedName, type Sheet, type Workbook } from '../workbook';

export interface ComputeScope {
  readonly book: Workbook;
  readonly sheet: Sheet;
  readonly known: (name: string) => boolean;
  readonly judged: Map<DefinedName, boolean>;
}

export const definedFor = (
  book: Workbook,
  sheet: Sheet,
  reference: Extract<FormulaReference, { readonly kind: typeof FormulaReferenceKind.Name }>,
): DefinedName | undefined => {
  const home = localSheet(book, reference, sheet);

  return home === undefined ? undefined : book.names.resolve(reference.name, home);
};

const nameComputes = (defined: DefinedName, scope: ComputeScope): boolean => {
  const judged = scope.judged.get(defined);

  if (judged !== undefined) {
    return judged;
  }

  scope.judged.set(defined, true);

  const computes = computable(defined.ast, scope);

  scope.judged.set(defined, computes);
  return computes;
};

export const namesCompute = (
  references: readonly FormulaReference[],
  scope: ComputeScope,
): boolean =>
  references.every((reference) => {
    const defined =
      reference.kind === FormulaReferenceKind.Name
        ? definedFor(scope.book, scope.sheet, reference)
        : undefined;

    return defined === undefined || nameComputes(defined, scope);
  });

export const computable = (ast: FormulaNode, scope: ComputeScope): boolean => {
  const unread = findNode(
    ast,
    (node) =>
      node.kind === FormulaNodeKind.Opaque ||
      (node.kind === FormulaNodeKind.Call && !scope.known(node.name)) ||
      (node.kind === FormulaReferenceKind.Structured && node.book !== undefined),
  );

  return unread === undefined && namesCompute(formulaReferences(ast), scope);
};
