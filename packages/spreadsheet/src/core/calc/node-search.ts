import { FormulaNodeKind, FormulaReferenceKind, type FormulaNode } from '../formula/formula.types';
import { formulaReferences, isReference, type FormulaReference } from '../formula/references';
import { findNode } from '../formula/walk';
import { localSheet, type DefinedName, type Sheet, type Workbook } from '../workbook';

export interface NodeSearch {
  readonly book: Workbook;
  readonly sheet: Sheet;
  readonly wanted: (node: FormulaNode) => boolean;
  readonly judged: Map<DefinedName, boolean>;
  readonly lost?: ((defined: DefinedName) => boolean) | undefined;
}

export const definedFor = (
  book: Workbook,
  sheet: Sheet,
  reference: Extract<FormulaReference, { readonly kind: typeof FormulaReferenceKind.Name }>,
): DefinedName | undefined => {
  const home = localSheet(book, reference, sheet);

  return home === undefined ? undefined : book.names.resolve(reference.name, home);
};

const nameReaches = (defined: DefinedName, search: NodeSearch): boolean => {
  const judged = search.judged.get(defined);

  if (judged !== undefined) {
    return judged;
  }

  search.judged.set(defined, false);

  const reaches = reachesNode(defined.ast, search);

  search.judged.set(defined, reaches);
  return reaches;
};

export const namesReach = (references: readonly FormulaReference[], search: NodeSearch): boolean =>
  references.some((reference) => {
    const defined =
      reference.kind === FormulaReferenceKind.Name
        ? definedFor(search.book, search.sheet, reference)
        : undefined;

    return (
      defined !== undefined && (search.lost?.(defined) === true || nameReaches(defined, search))
    );
  });

export const reachesNode = (ast: FormulaNode, search: NodeSearch): boolean =>
  findNode(ast, search.wanted) !== undefined || namesReach(formulaReferences(ast), search);

export const readsClosedBook = (book: Workbook, reference: FormulaReference): boolean => {
  if (reference.book === undefined) {
    return false;
  }

  const external = book.externals[reference.book - 1];

  return external === undefined || external.linked;
};

const uncomputableReference = (book: Workbook, reference: FormulaReference): boolean =>
  (reference.kind === FormulaReferenceKind.Structured && reference.book !== undefined) ||
  readsClosedBook(book, reference);

export const uncomputableIn = (
  book: Workbook,
  sheet: Sheet,
  known: (name: string) => boolean,
): NodeSearch => ({
  book,
  sheet,
  judged: new Map(),
  wanted: (node) =>
    node.kind === FormulaNodeKind.Opaque ||
    (node.kind === FormulaNodeKind.Call && !known(node.name)) ||
    (isReference(node) && uncomputableReference(book, node)),
});
