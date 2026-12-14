import { MAX_COLS, MAX_ROWS } from '../address';
import { FillPattern, UnderlineStyle, type CellAddress, type CellRange } from '../cell.types';
import type { CellDecoration, FontStyle } from '../decorations';
import type { LineLayouts, LineStyle } from '../layout/layout.types';
import { withLineStyles } from '../layout/line-layouts';
import { layoutDelta } from '../layout/merge-layout';
import type { Sheet, Workbook } from '../workbook';
import { cellKey } from './contents';
import {
  HorizontalAlign,
  StyleChangeKind,
  TextMark,
  type CellLook,
  type DecorationChange,
  type StyleChange,
} from './restyle.types';
import { StepKind, type CellEdit, type WorkbookStep } from './step.types';

interface StylePlane {
  readonly own: (row: number, col: number) => number;
  readonly ownIn: (range: CellRange, visit: (row: number, col: number) => void) => void;
  readonly pick: (style: LineStyle) => number;
  readonly styled: (style: LineStyle | undefined, id: number) => LineStyle;
  readonly next: (id: number) => number;
  readonly edit: (row: number, col: number, id: number) => CellEdit;
}

interface Restyling {
  readonly plane: StylePlane;
  readonly rows: LineLayouts;
  readonly cols: LineLayouts;
  readonly rowStyles: Map<number, LineStyle>;
  readonly colStyles: Map<number, LineStyle>;
  readonly edits: Map<number, CellEdit>;
}

const ALIGNS: ReadonlySet<string> = new Set(Object.values(HorizontalAlign));

const isAlign = (value: string | undefined): value is HorizontalAlign =>
  value !== undefined && ALIGNS.has(value);

const isWholeCols = (range: CellRange): boolean => range.top === 0 && range.bottom === MAX_ROWS - 1;

const isWholeRows = (range: CellRange): boolean => range.left === 0 && range.right === MAX_COLS - 1;

const compact = <T extends object>(value: T): T | undefined =>
  Object.values(value).some((item) => item !== undefined) ? value : undefined;

const markFont = (mark: TextMark, on: boolean): FontStyle => {
  switch (mark) {
    case TextMark.Bold:
      return { bold: on || undefined };
    case TextMark.Italic:
      return { italic: on || undefined };
    case TextMark.Underline:
      return { underline: on ? UnderlineStyle.Single : undefined };
    case TextMark.Strike:
      return { strike: on || undefined };
  }
};

const withFont = (decoration: CellDecoration, font: FontStyle): CellDecoration => ({
  ...decoration,
  font: compact({ ...decoration.font, ...font }),
});

export const restyled = (decoration: CellDecoration, change: DecorationChange): CellDecoration => {
  switch (change.kind) {
    case StyleChangeKind.Mark:
      return withFont(decoration, markFont(change.mark, change.on));
    case StyleChangeKind.Color:
      return withFont(decoration, { color: change.color });
    case StyleChangeKind.Fill:
      return {
        ...decoration,
        fill:
          change.color === undefined
            ? undefined
            : { pattern: FillPattern.Solid, foreground: change.color },
      };
    case StyleChangeKind.Align:
      return {
        ...decoration,
        alignment: compact({ ...decoration.alignment, horizontal: change.align }),
      };
  }
};

const resolve = (
  own: number,
  row: LineStyle | undefined,
  col: LineStyle | undefined,
  pick: (style: LineStyle) => number,
): number => {
  if (own !== 0) {
    return own;
  }
  if (row !== undefined) {
    return pick(row);
  }
  return col === undefined ? 0 : pick(col);
};

const pickDecoration = (style: LineStyle): number => style.decoration;

const pickFormat = (style: LineStyle): number => style.format;

export const decorationIdAt = (sheet: Sheet, row: number, col: number): number =>
  resolve(
    sheet.decorations.get(row, col),
    sheet.layout.rows.get(row)?.style,
    sheet.layout.cols.get(col)?.style,
    pickDecoration,
  );

export const formatIdAt = (sheet: Sheet, row: number, col: number): number =>
  resolve(
    sheet.formats.get(row, col),
    sheet.layout.rows.get(row)?.style,
    sheet.layout.cols.get(col)?.style,
    pickFormat,
  );

export const cellLookAt = (book: Workbook, sheet: Sheet, cell: CellAddress): CellLook => {
  const { font, fill, alignment } = book.decorations.get(decorationIdAt(sheet, cell.row, cell.col));

  const horizontal = alignment?.horizontal;

  return {
    bold: font?.bold === true,
    italic: font?.italic === true,
    underline: font?.underline !== undefined,
    strike: font?.strike === true,
    color: font?.color,
    fill: fill?.pattern === FillPattern.Solid ? fill.foreground : undefined,
    align: isAlign(horizontal) ? horizontal : undefined,
    format: book.formats.code(formatIdAt(sheet, cell.row, cell.col)),
  };
};

const decorationPlane = (book: Workbook, sheet: Sheet, change: DecorationChange): StylePlane => {
  const known = new Map<number, number>();

  return {
    own: (row, col) => sheet.decorations.get(row, col),
    ownIn: (range, visit) => {
      sheet.decorations.forEachInRange(range, (row, col) => {
        visit(row, col);
      });
    },
    pick: pickDecoration,
    styled: (style, id) => ({ format: style?.format ?? 0, decoration: id }),
    next: (id) => {
      const found = known.get(id);

      if (found !== undefined) {
        return found;
      }

      const made = book.decorations.id(restyled(book.decorations.get(id), change));

      known.set(id, made);
      return made;
    },
    edit: (row, col, id) => ({ row, col, decoration: book.decorations.get(id) }),
  };
};

const formatPlane = (book: Workbook, sheet: Sheet, code: string): StylePlane => {
  const id = book.formats.id(code);

  return {
    own: (row, col) => sheet.formats.get(row, col),
    ownIn: (range, visit) => {
      sheet.formats.forEachInRange(range, (row, col) => {
        visit(row, col);
      });
    },
    pick: pickFormat,
    styled: (style, format) => ({ format, decoration: style?.decoration ?? 0 }),
    next: () => id,
    edit: (row, col, format) => ({ row, col, format: book.formats.code(format) }),
  };
};

const styledLines = (lines: LineLayouts): number[] => {
  const found: number[] = [];

  lines.forEach((line, layout) => {
    if (layout.style === undefined) {
      return;
    }

    found.push(line);
  });

  return found;
};

const restyleLine = (
  plane: StylePlane,
  lines: LineLayouts,
  styles: Map<number, LineStyle>,
  line: number,
): void => {
  const style = lines.get(line)?.style;
  const before = style === undefined ? 0 : plane.pick(style);
  const after = plane.next(before);

  if (after === before) {
    return;
  }

  styles.set(line, plane.styled(style, after));
};

const restyleLines = (work: Restyling, range: CellRange): void => {
  const { plane, rows, cols, rowStyles, colStyles } = work;

  if (isWholeCols(range)) {
    for (let col = range.left; col <= range.right; col += 1) {
      restyleLine(plane, cols, colStyles, col);
    }
  }
  if (!isWholeRows(range)) {
    return;
  }

  const styledRows = isWholeCols(range) ? styledLines(rows) : undefined;

  if (styledRows !== undefined) {
    for (const row of styledRows) {
      restyleLine(plane, rows, rowStyles, row);
    }
    return;
  }

  for (let row = range.top; row <= range.bottom; row += 1) {
    restyleLine(plane, rows, rowStyles, row);
  }
};

const restyleCell = (work: Restyling, row: number, col: number): void => {
  const { plane, rows, cols, rowStyles, colStyles } = work;
  const own = plane.own(row, col);
  const rowStyle = rows.get(row)?.style;
  const colStyle = cols.get(col)?.style;
  const target = plane.next(resolve(own, rowStyle, colStyle, plane.pick));

  const after = resolve(
    own,
    rowStyles.get(row) ?? rowStyle,
    colStyles.get(col) ?? colStyle,
    plane.pick,
  );

  if (after === target) {
    return;
  }

  work.edits.set(cellKey(row, col), plane.edit(row, col, target));
};

const restyleBlock = (work: Restyling, range: CellRange): void => {
  for (let row = range.top; row <= range.bottom; row += 1) {
    for (let col = range.left; col <= range.right; col += 1) {
      restyleCell(work, row, col);
    }
  }
};

const restyleCrossings = (work: Restyling, range: CellRange): void => {
  if (isWholeCols(range)) {
    for (const row of styledLines(work.rows)) {
      restyleBlock(work, { ...range, top: row, bottom: row });
    }
    return;
  }

  for (const col of styledLines(work.cols)) {
    restyleBlock(work, { ...range, left: col, right: col });
  }
};

const restyleCells = (work: Restyling, range: CellRange): void => {
  const wholeCols = isWholeCols(range);
  const wholeRows = isWholeRows(range);

  if (!wholeCols && !wholeRows) {
    restyleBlock(work, range);
    return;
  }

  work.plane.ownIn(range, (row, col) => {
    restyleCell(work, row, col);
  });

  if (wholeCols && wholeRows) {
    return;
  }

  restyleCrossings(work, range);
};

export const restyleSteps = (
  book: Workbook,
  sheet: Sheet,
  ranges: readonly CellRange[],
  change: StyleChange,
): WorkbookStep[] => {
  const { layout } = sheet;

  const work: Restyling = {
    plane:
      change.kind === StyleChangeKind.Format
        ? formatPlane(book, sheet, change.code)
        : decorationPlane(book, sheet, change),
    rows: layout.rows,
    cols: layout.cols,
    rowStyles: new Map(),
    colStyles: new Map(),
    edits: new Map(),
  };

  for (const range of ranges) {
    restyleLines(work, range);
  }
  for (const range of ranges) {
    restyleCells(work, range);
  }

  const steps: WorkbookStep[] = [];

  const delta =
    work.rowStyles.size + work.colStyles.size === 0
      ? undefined
      : layoutDelta(layout, {
          ...layout,
          rows:
            work.rowStyles.size === 0 ? layout.rows : withLineStyles(layout.rows, work.rowStyles),
          cols:
            work.colStyles.size === 0 ? layout.cols : withLineStyles(layout.cols, work.colStyles),
        });

  if (delta !== undefined) {
    steps.push({ kind: StepKind.SetLayout, sheet: sheet.name, ...delta });
  }
  if (work.edits.size > 0) {
    steps.push({ kind: StepKind.SetCells, sheet: sheet.name, cells: [...work.edits.values()] });
  }
  return steps;
};
