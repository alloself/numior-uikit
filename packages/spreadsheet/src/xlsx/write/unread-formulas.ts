import type { Calculator } from '../../core/calc/calculator';
import { reachesNode, type NodeSearch } from '../../core/calc/node-search';
import { FormulaNodeKind, type FormulaNode } from '../../core/formula/formula.types';
import { isReference, type FormulaReference } from '../../core/formula/references';
import { sameValue } from '../../core/values';
import type { DefinedName, Sheet, Workbook } from '../../core/workbook';
import type { OriginalSheet, UnreadFormula } from '../read/read.types';
import type { XlsxLoss } from './write.types';

export interface UnreadFormulas {
  readonly losses: readonly XlsxLoss[];
  readonly stuck: (sheet: Sheet, ast: FormulaNode) => boolean;
  readonly stuckName: (defined: DefinedName) => boolean;
}

export const addressesMoved = (book: Workbook, originals: readonly OriginalSheet[]): boolean =>
  originals.length === 0 ||
  book.addresses.moved ||
  originals.some(({ key, name }) => book.keyed(key)?.name !== name);

const holdsImported = (
  book: Workbook,
  sheet: Sheet,
  calculator: Calculator,
  unread: readonly UnreadFormula[],
): boolean =>
  unread.length > 0 &&
  (book.addresses.movedOn(sheet.key) ||
    unread.some(
      ({ row, col, value }) =>
        calculator.formulaAt(sheet, row, col) === undefined &&
        sameValue(sheet.cells.get(row, col), value),
    ));

const memoized = (judge: (sheet: Sheet, ast: FormulaNode) => boolean): UnreadFormulas['stuck'] => {
  const judged = new Map<Sheet, WeakMap<FormulaNode, boolean>>();

  return (sheet, ast) => {
    const known = judged.get(sheet) ?? new WeakMap<FormulaNode, boolean>();
    const verdict = known.get(ast) ?? judge(sheet, ast);

    judged.set(sheet, known);
    known.set(ast, verdict);
    return verdict;
  };
};

const NOTHING_STUCK: Omit<UnreadFormulas, 'losses'> = {
  stuck: () => false,
  stuckName: () => false,
};

const readsLostBook = (book: Workbook, reference: FormulaReference, sourced: boolean): boolean => {
  if (reference.book === undefined) {
    return false;
  }

  const external = book.externals[reference.book - 1];

  return external === undefined || (external.linked && !sourced);
};

const homesOf = (book: Workbook): ((defined: DefinedName) => readonly Sheet[]) => {
  let scoped = false;

  book.names.forEach((defined) => {
    scoped ||= defined.scope !== undefined;
  });

  const shared = scoped ? book.sheets : book.sheets.slice(0, 1);

  return ({ scope }) => (scope === undefined ? shared : [scope]);
};

const searchesIn = (
  book: Workbook,
  search: Pick<NodeSearch, 'wanted' | 'lost'>,
): ((sheet: Sheet) => NodeSearch) => {
  const known = new Map<Sheet, NodeSearch>();

  return (sheet) => {
    const found = known.get(sheet) ?? { ...search, book, sheet, judged: new Map() };

    known.set(sheet, found);
    return found;
  };
};

const lostNames = (book: Workbook, wanted: NodeSearch['wanted']): ReadonlySet<DefinedName> => {
  const names = new Set<DefinedName>();
  const lost = new Set<DefinedName>();
  const homes = homesOf(book);
  let before = -1;

  book.names.forEach((defined) => {
    names.add(defined);
  });

  while (before < lost.size) {
    const searchOn = searchesIn(book, { wanted, lost: (defined) => lost.has(defined) });

    before = lost.size;

    for (const defined of names) {
      if (!homes(defined).some((home) => reachesNode(defined.ast, searchOn(home)))) {
        continue;
      }

      lost.add(defined);
      names.delete(defined);
    }
  }

  return lost;
};

const stuckIn = (
  book: Workbook,
  originals: readonly OriginalSheet[],
): Omit<UnreadFormulas, 'losses'> => {
  if (!addressesMoved(book, originals)) {
    return NOTHING_STUCK;
  }

  const sourced = originals.length > 0;

  const wanted = (node: FormulaNode): boolean =>
    node.kind === FormulaNodeKind.Opaque ||
    (isReference(node) && readsLostBook(book, node, sourced));

  const lost = lostNames(book, wanted);
  const searchOn = searchesIn(book, { wanted, lost: (defined) => lost.has(defined) });

  return {
    stuck: memoized((sheet, ast) => reachesNode(ast, searchOn(sheet))),
    stuckName: (defined) => lost.has(defined),
  };
};

const losingSheets = (
  book: Workbook,
  calculator: Calculator,
  originals: readonly OriginalSheet[],
  stuck: UnreadFormulas['stuck'],
): ReadonlySet<Sheet> => {
  const losing = new Set<Sheet>();

  calculator.forEachFormula((sheet, _row, _col, ast) => {
    if (losing.has(sheet) || !stuck(sheet, ast)) {
      return;
    }

    losing.add(sheet);
  });

  originals.forEach(({ key, unread }) => {
    const sheet = book.keyed(key);

    if (sheet === undefined || !holdsImported(book, sheet, calculator, unread)) {
      return;
    }

    losing.add(sheet);
  });

  return losing;
};

const stuckNames = (book: Workbook, stuckName: UnreadFormulas['stuckName']): XlsxLoss[] => {
  const losses: XlsxLoss[] = [];

  book.names.forEach((defined) => {
    if (!stuckName(defined)) {
      return;
    }

    losses.push({
      sheet: defined.scope?.name ?? '',
      reason: 'unread-name',
      name: defined.name,
    });
  });

  return losses;
};

export const unreadFormulas = (
  book: Workbook,
  calculator: Calculator,
  originals: readonly OriginalSheet[],
): UnreadFormulas => {
  const { stuck, stuckName } = stuckIn(book, originals);
  const losing = losingSheets(book, calculator, originals, stuck);

  const losses = book.sheets.reduce<XlsxLoss[]>((found, sheet) => {
    if (losing.has(sheet)) {
      found.push({ sheet: sheet.name, reason: 'unread-formula' });
    }

    return found;
  }, []);

  return { stuck, stuckName, losses: [...losses, ...stuckNames(book, stuckName)] };
};
