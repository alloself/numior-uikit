import { dateOffset } from '../../core/format/number-locale';
import { MAX_COLS, MAX_ROWS, containsCell, parseRange } from '../../core/address';
import { bookArrays, withImplicitIntersections } from '../../core/calc/array-formula';
import type { Calculator } from '../../core/calc/calculator';
import { namesReach, readsClosedBook, type NodeSearch } from '../../core/calc/node-search';
import {
  CellValueKind,
  type CellError,
  type CellRange,
  type CellValue,
} from '../../core/cell.types';
import {
  FormulaNodeKind,
  FormulaReferenceKind,
  type FormulaNode,
} from '../../core/formula/formula.types';
import { eachNode, operandsOf } from '../../core/formula/walk';
import { formulaReferences } from '../../core/formula/references';
import {
  EMPTY,
  booleanValue,
  errorValue,
  isCellError,
  numberValue,
  textValue,
} from '../../core/values';
import type { Sheet, Workbook } from '../../core/workbook';
import type { DifferentialStyle } from '../../core/conditional/conditional.types';
import { XmlBoolean, type XmlAttribute } from '../xml/xml.types';
import {
  X14,
  createConditionalCollector,
  createExtensionCollector,
  withAutomaticEnds,
} from './conditional-part';
import { decodeXstring } from '../xml/xstring';
import { createFragmentRecorder } from './fragment-part';
import { SHEET_SPECS, opaqueInSheet } from './fragment-specs';
import { createLayoutCollector } from './layout-part';
import type { ZipArchive } from '../zip/zip.types';
import { MAIN, attributeOf, numberOf, readPart, type PartOptions } from './ooxml';
import { CellCapture, FormulaKind, type UnreadFormula, type WhatIfTable } from './read.types';
import { CellTypeCode, OoxmlElement } from '../ooxml.types';
import { FormatCode, type DateSystem } from '../../core/format/format.types';
import { parseFileFormula } from './file-formula';
import { offsetText } from '../../core/formula/spans';

export interface SheetContext {
  readonly book: Workbook;
  readonly calculator: Calculator;
  readonly sheet: Sheet;
  readonly strings: readonly string[];
  readonly errors: readonly (CellError | undefined)[];
  readonly formats: readonly string[];
  readonly decorations: readonly number[];
  readonly differentials: readonly DifferentialStyle[];
  readonly known: (name: string) => boolean;
  readonly uncomputable: NodeSearch;
  readonly recalculate: boolean;
}

export interface SheetCounts {
  formulas: number;
  kept: number;
  unparsed: number;
  opaque: number;
  dataTables: number;
  merges: number;
  conditional: number;
  validations: number;
  hyperlinks: number;
  drawings: number;
  comments: number;
  layout: number;
  protection: number;
  externalTables: number;
  readonly unread: UnreadFormula[];
  readonly whatIf: Omit<WhatIfTable, 'values'>[];
  readonly unknown: Set<string>;
}

export type SheetCountKey = Exclude<keyof SheetCounts, 'unknown' | 'unread' | 'whatIf'>;

interface SharedMaster {
  readonly range: CellRange;
  readonly row: number;
  readonly col: number;
  readonly ast: FormulaNode;
}

interface CellFormula {
  kind: FormulaKind;
  ref: string | undefined;
  shared: string | undefined;
  attributes: readonly XmlAttribute[];
  text: string;
}

interface Cell {
  row: number;
  col: number;
  type: string;
  style: number;
  slot: number;
  value: string;
  inline: string;
  formula: CellFormula | undefined;
}

interface AwaitingFormula {
  readonly cell: Cell;
  readonly value: CellValue;
}

const SPREADSHEET = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

const DAY_MS = 86_400_000;

const EPOCH_SERIAL = 25_569;

const COUNTED: Readonly<Record<string, SheetCountKey>> = {
  dataValidation: 'validations',
  hyperlink: 'hyperlinks',
  drawing: 'drawings',
  legacyDrawing: 'comments',
  pane: 'layout',
  sheetProtection: 'protection',
};

const VIEW_ELEMENTS: Readonly<Record<string, 'view' | 'pane' | 'format'>> = {
  sheetView: 'view',
  pane: 'pane',
  sheetFormatPr: 'format',
};

const emptyCounts = (): SheetCounts => ({
  formulas: 0,
  kept: 0,
  unparsed: 0,
  opaque: 0,
  dataTables: 0,
  merges: 0,
  conditional: 0,
  validations: 0,
  hyperlinks: 0,
  drawings: 0,
  comments: 0,
  layout: 0,
  protection: 0,
  externalTables: 0,
  unread: [],
  whatIf: [],
  unknown: new Set(),
});

const upperLetter = (code: number): boolean => code >= 65 && code <= 90;

const inSheet = (row: number, col: number): boolean =>
  Number.isInteger(row) && row >= 0 && row < MAX_ROWS && col >= 0 && col < MAX_COLS;

export const cellOf = (reference: string): { row: number; col: number } | undefined => {
  let col = 0;
  let index = 0;

  while (index < reference.length && upperLetter(reference.charCodeAt(index))) {
    col = col * 26 + reference.charCodeAt(index) - 64;
    index += 1;
  }

  const row = Number(reference.slice(index));

  return col === 0 || !Number.isInteger(row) || row < 1 || row > MAX_ROWS || col > MAX_COLS
    ? undefined
    : { row: row - 1, col: col - 1 };
};

const richError = (
  cell: Cell,
  errors: readonly (CellError | undefined)[],
): CellValue | undefined => {
  const code = cell.type === CellTypeCode.Error ? errors[cell.slot - 1] : undefined;

  return code === undefined ? undefined : errorValue(code);
};

export const valueOf = (
  cell: Pick<Cell, 'type' | 'value' | 'inline'>,
  strings: readonly string[],
  dates: DateSystem,
): CellValue => {
  switch (cell.type) {
    case CellTypeCode.SharedString:
      return textValue(strings[numberOf(cell.value, -1)] ?? '');
    case CellTypeCode.FormulaString:
      return textValue(decodeXstring(cell.value));
    case CellTypeCode.InlineString:
      return textValue(decodeXstring(cell.inline));
    case CellTypeCode.Boolean:
      return booleanValue(cell.value === XmlBoolean.One || cell.value === XmlBoolean.True);
    case CellTypeCode.Error:
      return isCellError(cell.value) ? errorValue(cell.value) : errorValue('#VALUE!');
    case CellTypeCode.Date: {
      const time = Date.parse(cell.value.endsWith('Z') ? cell.value : `${cell.value}Z`);

      return Number.isFinite(time)
        ? numberValue(time / DAY_MS + EPOCH_SERIAL - dateOffset(dates))
        : EMPTY;
    }
    default:
      return cell.value === '' ? EMPTY : numberValue(numberOf(cell.value, 0));
  }
};

const callsIn = (node: FormulaNode, visit: (name: string) => void): void => {
  eachNode(
    node,
    (item) => {
      if (item.kind !== FormulaNodeKind.Call) {
        return;
      }

      visit(item.name);
    },
    operandsOf,
  );
};

const formulaKind = (text: string | undefined): FormulaKind => {
  switch (text) {
    case FormulaKind.Shared:
    case FormulaKind.Array:
    case FormulaKind.DataTable:
      return text;
    default:
      return 'normal';
  }
};

const spillOf = (cell: Cell): CellRange | undefined =>
  cell.formula?.kind === FormulaKind.Array && cell.formula.ref !== undefined
    ? parseRange(cell.formula.ref)
    : undefined;

const rangeOf = ({ row, col, formula }: Cell): CellRange =>
  (formula?.ref === undefined ? undefined : parseRange(formula.ref)) ?? {
    top: row,
    left: col,
    bottom: row,
    right: col,
  };

const isOneCell = ({ top, left, bottom, right }: CellRange): boolean =>
  top === bottom && left === right;

const isBlank = ({ kind, shared, text }: CellFormula): boolean =>
  kind !== FormulaKind.DataTable && shared === undefined && text.trim() === '';

export const readSheetPart = async (
  archive: ZipArchive,
  part: string,
  context: SheetContext,
  options: PartOptions,
): Promise<SheetCounts> => {
  const { calculator, sheet } = context;
  const counts = emptyCounts();
  const shared = new Map<string, SharedMaster[]>();
  const awaiting: AwaitingFormula[] = [];
  let row = -1;
  let col = -1;
  let cell: Cell | undefined;
  let capture: CellCapture | undefined;
  let phonetic = 0;
  const conditional = createConditionalCollector(context.differentials);
  const extensions = createExtensionCollector();
  const layout = createLayoutCollector(context);

  const recorder = createFragmentRecorder({
    specs: SHEET_SPECS,
    inherit: SPREADSHEET,
    opaqueTop: opaqueInSheet,
  });

  let depth = 0;
  let inData = false;

  const coveringMaster = (key: string, current: Cell): SharedMaster | undefined =>
    shared.get(key)?.findLast(({ range }) => containsCell(range, current.row, current.col));

  const sharedOf = (key: string, current: Cell): FormulaNode | undefined => {
    const known = shared.get(key) ?? [];
    const only = known.length === 1 ? known[0] : undefined;

    const master =
      coveringMaster(key, current) ??
      (only !== undefined && isOneCell(only.range) ? only : undefined);

    return master?.ast.kind === FormulaNodeKind.Opaque
      ? {
          kind: 'opaque',
          text: offsetText(master.ast.text, current.row - master.row, current.col - master.col),
        }
      : master?.ast;
  };

  const share = (current: Cell, ast: FormulaNode): FormulaNode => {
    const { kind, shared: key } = current.formula ?? {};

    if (kind === FormulaKind.Shared && key !== undefined) {
      const master = { range: rangeOf(current), row: current.row, col: current.col, ast };

      const known = shared.get(key) ?? [];

      known.push(master);
      shared.set(key, known);
    }

    return ast;
  };

  const astOf = (current: Cell): FormulaNode | undefined => {
    const formula = current.formula;

    if (formula === undefined) {
      return undefined;
    }
    if (formula.text === '' && formula.shared !== undefined) {
      return sharedOf(formula.shared, current);
    }

    const parsed = parseFileFormula(formula.text, current);

    if (!parsed.ok) {
      return share(current, { kind: 'opaque', text: formula.text });
    }

    return formula.kind === FormulaKind.Array
      ? parsed.ast
      : share(
          current,
          withImplicitIntersections(
            parsed.ast,
            bookArrays(context.book, calculator.functions, sheet),
          ),
        );
  };

  const awaitsMaster = (current: Cell): boolean =>
    current.formula?.text === '' &&
    current.formula.shared !== undefined &&
    coveringMaster(current.formula.shared, current) === undefined;

  const importUnread = (current: Cell, value: CellValue): void => {
    if (current.formula?.kind === FormulaKind.DataTable) {
      counts.dataTables += 1;

      counts.whatIf.push({
        range: rangeOf(current),
        attributes: current.formula.attributes,
      });
    } else {
      counts.unparsed += 1;
      counts.unread.push({ row: current.row, col: current.col, value });
    }

    calculator.importValue(sheet, current.row, current.col, value);
  };

  const commitFormula = (current: Cell, value: CellValue): void => {
    const ast = current.formula?.kind === FormulaKind.DataTable ? undefined : astOf(current);

    if (ast === undefined) {
      importUnread(current, value);
      return;
    }

    const opaque = ast.kind === FormulaNodeKind.Opaque;
    let known = !opaque;

    callsIn(ast, (name) => {
      if (context.known(name)) {
        return;
      }

      counts.unknown.add(name);
      known = false;
    });

    const references = formulaReferences(ast);

    const external = references.some(
      (reference) =>
        reference.kind === FormulaReferenceKind.Structured && reference.book !== undefined,
    );

    const linked = references.some((reference) => readsClosedBook(context.book, reference));
    const blocked = linked || namesReach(references, context.uncomputable);

    known &&= !blocked;
    counts.formulas += 1;
    counts.opaque += opaque || blocked ? 1 : 0;
    counts.kept += known ? 0 : 1;
    counts.externalTables += external ? 1 : 0;

    calculator.importFormula(sheet, current.row, current.col, ast, {
      value,
      spill: spillOf(current),
      recalculate: context.recalculate,
      keep: !known || external,
    });
  };

  const commitAwaiting = (): void => {
    for (const { cell: current, value } of awaiting) {
      commitFormula(current, value);
    }
  };

  const commit = (current: Cell): void => {
    const value =
      richError(current, context.errors) ?? valueOf(current, context.strings, context.book.dates);

    const format = context.formats[current.style];

    if (awaitsMaster(current)) {
      awaiting.push({ cell: current, value });
    } else if (current.formula !== undefined && !isBlank(current.formula)) {
      commitFormula(current, value);
    } else if (value.kind !== CellValueKind.Empty) {
      calculator.importValue(sheet, current.row, current.col, value);
    }
    const decoration = context.decorations[current.style] ?? 0;

    if (format !== undefined && format !== FormatCode.General) {
      sheet.formats.set(current.row, current.col, context.book.formats.id(format));
    }
    if (decoration === 0) {
      return;
    }

    sheet.decorations.set(current.row, current.col, decoration);
  };

  const openCell = (attributes: readonly XmlAttribute[]): void => {
    const reference = attributeOf(attributes, 'r');
    const place = reference === undefined ? { row, col: col + 1 } : cellOf(reference);

    if (place === undefined) {
      cell = undefined;
      return;
    }
    row = place.row;
    col = place.col;
    if (!inSheet(row, col)) {
      cell = undefined;
      return;
    }

    cell = {
      row,
      col,
      type: attributeOf(attributes, 't') ?? 'n',
      style: numberOf(attributeOf(attributes, 's'), 0),
      slot: numberOf(attributeOf(attributes, 'vm'), 0),
      value: '',
      inline: '',
      formula: undefined,
    };
  };

  const openRow = (attributes: readonly XmlAttribute[]): void => {
    row = numberOf(attributeOf(attributes, 'r'), row + 2) - 1;
    col = -1;
    if (!inSheet(row, 0)) {
      return;
    }

    counts.layout += attributeOf(attributes, 'customHeight') === XmlBoolean.One ? 1 : 0;
    layout.row(row, attributes);
  };

  const openMain = (local: string, attributes: readonly XmlAttribute[]): void => {
    switch (local) {
      case OoxmlElement.Row:
        openRow(attributes);
        return;
      case OoxmlElement.Col:
        counts.layout += 1;
        layout.col(attributes);
        return;
      case OoxmlElement.MergeCell:
        counts.merges += 1;
        layout.merge(attributeOf(attributes, 'ref'));
        return;

      case OoxmlElement.C:
        openCell(attributes);
        return;
      case OoxmlElement.V:
        capture = 'value';
        return;
      case OoxmlElement.F:
        capture = 'formula';
        if (cell !== undefined) {
          cell.formula = {
            kind: formulaKind(attributeOf(attributes, 't')),
            ref: attributeOf(attributes, 'ref'),
            shared: attributeOf(attributes, 'si'),
            attributes,
            text: '',
          };
        }
        return;
      case OoxmlElement.T:
        capture = cell !== undefined && phonetic === 0 ? 'inline' : undefined;
        return;
      case OoxmlElement.RPh:
        phonetic += 1;
        return;
      default: {
        const counted = COUNTED[local];
        const view = VIEW_ELEMENTS[local];

        if (counted !== undefined) {
          counts[counted] += 1;
        }
        if (view !== undefined) {
          layout[view](attributes);
        }
      }
    }
  };

  await readPart(
    archive,
    part,
    {
      open: (element, attributes) => {
        if (depth === 1 && element.local === OoxmlElement.SheetData) {
          inData = true;
        } else if (depth >= 1 && !inData) {
          recorder.open(element, attributes);
        }
        depth += 1;
        if (
          conditional.inside() ||
          (element.local === OoxmlElement.ConditionalFormatting && MAIN.has(element.uri))
        ) {
          conditional.open(element, attributes);
        } else if (
          extensions.inside() ||
          (element.local === OoxmlElement.ConditionalFormatting && element.uri === X14)
        ) {
          extensions.open(element, attributes);
        } else if (MAIN.has(element.uri)) {
          openMain(element.local, attributes);
        }
      },
      text: (text) => {
        if (depth >= 2 && !inData) {
          recorder.text(text);
        }
        if (conditional.inside()) {
          conditional.text(text);
          return;
        }
        if (extensions.inside()) {
          extensions.text(text);
          return;
        }
        if (cell === undefined) {
          return;
        }
        switch (capture) {
          case CellCapture.Value:
            cell.value += text;
            return;
          case CellCapture.Inline:
            cell.inline += text;
            return;
          case CellCapture.Formula:
            if (cell.formula !== undefined) {
              cell.formula.text += text;
            }
            return;
          default:
            return;
        }
      },
      close: (element) => {
        depth -= 1;
        if (inData && depth === 1) {
          inData = false;
          recorder.tail();
        } else if (depth >= 1 && !inData) {
          recorder.close(element);
        }
        if (conditional.inside()) {
          conditional.close(element);
          return;
        }
        if (extensions.inside()) {
          extensions.close(element);
          return;
        }
        switch (element.local) {
          case OoxmlElement.C:
            if (cell !== undefined) {
              commit(cell);
            }
            cell = undefined;
            return;
          case OoxmlElement.RPh:
            phonetic -= 1;
            return;
          case OoxmlElement.V:
          case OoxmlElement.F:
          case OoxmlElement.T:
            capture = undefined;
            return;
          default:
            return;
        }
      },
    },
    options,
  );

  commitAwaiting();

  sheet.conditional = withAutomaticEnds([...conditional.formats(), ...extensions.formats()]);
  sheet.layout = { ...layout.layout(), xml: recorder.result() };
  counts.conditional = conditional.foreign();
  return counts;
};
