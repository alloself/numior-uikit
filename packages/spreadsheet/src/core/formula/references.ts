import {
  FormulaNodeKind,
  FormulaReferenceKind,
  UnaryOperator,
  type FormulaNode,
  type SpanNode,
} from './formula.types';
import { mapSpan, sameName } from './sheet-names';
import { childrenOf, eachNode, foldFormula, withChildren } from './walk';

export type FormulaReference = Extract<
  FormulaNode,
  {
    readonly kind:
      | typeof FormulaNodeKind.Cell
      | typeof FormulaNodeKind.Range
      | typeof FormulaNodeKind.Columns
      | typeof FormulaNodeKind.Rows
      | typeof FormulaNodeKind.Spill
      | typeof FormulaNodeKind.Name
      | typeof FormulaNodeKind.Structured;
  }
>;

export type SymbolicReference = Extract<
  FormulaReference,
  { readonly kind: typeof FormulaReferenceKind.Name | typeof FormulaReferenceKind.Structured }
>;

export type SheetReference = Exclude<
  FormulaReference,
  { readonly kind: typeof FormulaReferenceKind.Structured } | SpanNode
>;

type Visitor = (reference: FormulaReference) => FormulaNode;

export type ReadsArgument = (name: string, index: number, count: number, read: boolean) => boolean;

export interface PlacedReference {
  readonly reference: FormulaReference;
  readonly read: boolean;
}

interface Placed {
  readonly node: FormulaNode;
  readonly read: boolean;
}

export const acrossSheets = (node: FormulaNode): node is SpanNode =>
  'sheet' in node && typeof node.sheet === 'object';

export const onSheetNamed = (
  reference: FormulaReference,
  name: string,
): reference is SheetReference =>
  reference.kind !== FormulaReferenceKind.Structured &&
  !acrossSheets(reference) &&
  reference.book === undefined &&
  reference.sheet !== undefined &&
  sameName(reference.sheet, name);

export const sheetsMapped = (
  reference: FormulaReference,
  map: (sheet: string) => string | undefined,
  order?: readonly string[],
): FormulaReference | undefined => {
  if (acrossSheets(reference)) {
    const place = mapSpan(reference.sheet, map, order);

    if (place === undefined) {
      return undefined;
    }
    return place.sheet === reference.sheet ? reference : { ...reference, ...place };
  }
  if (
    reference.kind === FormulaReferenceKind.Structured ||
    reference.book !== undefined ||
    reference.sheet === undefined
  ) {
    return reference;
  }

  const sheet = map(reference.sheet);

  if (sheet === undefined) {
    return undefined;
  }
  return sheet === reference.sheet ? reference : { ...reference, sheet };
};

export const isSymbolic = (reference: FormulaReference): reference is SymbolicReference =>
  reference.kind === FormulaReferenceKind.Name ||
  reference.kind === FormulaReferenceKind.Structured;

const REFERENCE_KINDS = new Set<FormulaNode['kind']>([
  'cell',
  'range',
  'columns',
  'rows',
  'spill',
  'name',
  'structured',
]);

export const isReference = (node: FormulaNode): node is FormulaReference =>
  REFERENCE_KINDS.has(node.kind);

const ADDRESSES = new Set<FormulaNode['kind']>(['cell', 'range', 'columns', 'rows']);

const EVERY_ARGUMENT: ReadsArgument = () => true;

const unread = (node: FormulaNode): Placed => ({ node, read: false });

const placedChildren = (
  { node, read }: Placed,
  readsArgument: ReadsArgument,
): readonly Placed[] => {
  switch (node.kind) {
    case FormulaNodeKind.Areas:
      return [unread(node.left), unread(node.right)];
    case FormulaNodeKind.Union:
      return node.areas.map(unread);
    case FormulaNodeKind.Unary:
      return [{ node: node.operand, read: read || node.op !== UnaryOperator.Intersect }];
    case FormulaNodeKind.Call:
      return node.args.map((arg, index) => ({
        node: arg,
        read: readsArgument(node.name, index, node.args.length, read),
      }));
    default:
      return childrenOf(node).map((child) => ({ node: child, read: true }));
  }
};

const descendPast = (node: FormulaNode): readonly FormulaNode[] =>
  isReference(node) ? [] : childrenOf(node);

export const formulaReferences = (node: FormulaNode): FormulaReference[] => {
  const found: FormulaReference[] = [];

  eachNode(
    node,
    (item) => {
      if (!isReference(item)) {
        return;
      }

      found.push(item);
    },
    descendPast,
  );

  return found;
};

export const readReferences = (
  root: FormulaNode,
  readsArgument: ReadsArgument = EVERY_ARGUMENT,
  read = true,
): PlacedReference[] => {
  const found: PlacedReference[] = [];
  const waiting: Placed[] = [{ node: root, read }];

  for (let item = waiting.pop(); item !== undefined; item = waiting.pop()) {
    if (isReference(item.node)) {
      if (!item.read && ADDRESSES.has(item.node.kind)) {
        continue;
      }

      found.push({ reference: item.node, read: item.read });
      continue;
    }

    const children = placedChildren(item, readsArgument);

    for (let index = children.length - 1; index >= 0; index -= 1) {
      const child = children[index];

      if (child === undefined) {
        continue;
      }

      waiting.push(child);
    }
  }
  return found;
};

export const mapReferences = (node: FormulaNode, visit: Visitor): FormulaNode =>
  foldFormula<FormulaNode>(
    node,
    (item, children) => (isReference(item) ? visit(item) : withChildren(item, children)),
    descendPast,
  );
