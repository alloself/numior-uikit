import type { NuiTableCellStyle, NuiTableWrappedText } from '@numior/table';
import {
  CellValueKind,
  MAX_COLS,
  containsCell,
  decorationIdAt,
  withLineSizes,
  type CellRange,
  type Sheet,
  type SheetLayout,
  type Workbook,
} from '../core';
import {
  DEFAULT_ROW_POINTS,
  LEAST_COLUMN_WIDTH,
  lineSizesOf,
  pixelsToPoints,
  pointsToPixels,
} from './sheet-cells';
import type { LineSpan } from './sheet-line-spans';
import type { SheetCells, WrapMeasure } from './sheet.types';

export interface RowFitOptions {
  readonly book: Workbook;
  readonly sheet: Sheet;
  readonly cells: Pick<SheetCells, 'lookAt'>;
  readonly near: LineSpan | undefined;
  readonly whole: boolean;
  readonly wrappedSizes: WrapMeasure;
}

export interface RowFit {
  readonly heights: ReadonlyMap<number, number | undefined>;
  readonly usual: number;
  readonly filled: boolean;
  readonly skipped: readonly LineSpan[];
}

interface CellFont {
  readonly points: number;
  readonly wrap: boolean;
}

interface WrappedCell {
  readonly row: number;
  readonly points: number;
  readonly text: number;
}

interface TextPlaces {
  readonly texts: NuiTableWrappedText[];
  readonly chars: () => number;
  readonly place: (text: string, width: number, style: NuiTableCellStyle | undefined) => number;
}

interface RowScan {
  readonly needs: Map<number, number>;
  readonly isFilled: () => boolean;
  readonly wrapped: WrappedCell[];
  readonly texts: readonly NuiTableWrappedText[];
  readonly read: (block: LineSpan) => number;
}

interface UsualRow {
  readonly usual: number;
  readonly least: number;
}

type IsCovered = (row: number, col: number) => boolean;

export const FIT_CELLS = 200_000;

export const FIT_TEXTS = 2000;

const FIT_CHARS = 200_000;

const BLOCK_ROWS = 512;

const TALLEST_ROW = 409.5;

const BASE_SIZE = 11;

const LINE_RATIO = 1.277;

const LINE_EXTRA = 0.22;

const GRID_LINE = 1;

const NO_MERGES: readonly CellRange[] = [];

const linePoints = (size: number): number =>
  pixelsToPoints(Math.ceil(pointsToPixels(size) * LINE_RATIO + LINE_EXTRA));

const plainRow = (book: Workbook): number =>
  linePoints(book.decorations.defaultFont.size ?? BASE_SIZE);

const spanOf = (first: number, last: number): LineSpan[] => (first > last ? [] : [{ first, last }]);

const blockOf = (row: number): number => Math.floor(row / BLOCK_ROWS);

const blockEnd = (row: number): number => (blockOf(row) + 1) * BLOCK_ROWS - 1;

const blocksIn = ({ first, last }: LineSpan): LineSpan[] => {
  const blocks: LineSpan[] = [];

  for (let start = first; start <= last; start = blockEnd(start) + 1) {
    blocks.push({ first: start, last: Math.min(last, blockEnd(start)) });
  }
  return blocks;
};

const blocksOf = (spans: readonly LineSpan[], near: LineSpan | undefined): LineSpan[] => {
  if (near === undefined) {
    return spans.flatMap(blocksIn);
  }

  const seen = spans.flatMap(({ first, last }) =>
    spanOf(Math.max(first, near.first), Math.min(last, near.last)),
  );

  const rest = spans.flatMap(({ first, last }) => [
    ...spanOf(first, Math.min(last, near.first - 1)),
    ...spanOf(Math.max(first, near.last + 1), last),
  ]);

  return [...seen, ...rest].flatMap(blocksIn);
};

const createFonts = (book: Workbook): ((decoration: number) => CellFont) => {
  const known = new Map<number, CellFont>();
  const base = book.decorations.defaultFont.size ?? BASE_SIZE;

  return (decoration) => {
    const cached = known.get(decoration);

    if (cached !== undefined) {
      return cached;
    }

    const { font, alignment } = book.decorations.get(decoration);

    const found = { points: linePoints(font?.size ?? base), wrap: alignment?.wrap === true };

    known.set(decoration, found);
    return found;
  };
};

const columnRow = (sheet: Sheet, fontOf: (decoration: number) => CellFont): number => {
  let tallest = 0;

  sheet.layout.cols.forEach((_col, { style }) => {
    tallest = style === undefined ? tallest : Math.max(tallest, fontOf(style.decoration).points);
  });

  return tallest;
};

const addTo = (groups: Map<number, CellRange[]>, key: number, merge: CellRange): void => {
  const group = groups.get(key);

  if (group === undefined) {
    groups.set(key, [merge]);
    return;
  }

  group.push(merge);
};

const mergesByBlock = (
  merges: readonly CellRange[],
  blocks: readonly LineSpan[],
): ReadonlyMap<number, readonly CellRange[]> => {
  const wanted = new Set(blocks.map(({ first }) => blockOf(first)));
  const found = new Map<number, CellRange[]>();

  for (const merge of merges) {
    if (merge.bottom - merge.top > BLOCK_ROWS * wanted.size) {
      wanted.forEach((block) => {
        addTo(found, block, merge);
      });

      continue;
    }

    for (let block = blockOf(merge.top); block <= blockOf(merge.bottom); block += 1) {
      addTo(found, block, merge);
    }
  }
  return found;
};

const coveredIn = (merges: readonly CellRange[], block: LineSpan): IsCovered => {
  const rows = new Map<number, CellRange[]>();

  for (const merge of merges) {
    const bottom = Math.min(merge.bottom, block.last);

    for (let row = Math.max(merge.top, block.first); row <= bottom; row += 1) {
      addTo(rows, row, merge);
    }
  }
  return (row, col) => rows.get(row)?.some((merge) => containsCell(merge, row, col)) === true;
};

const rowsOf = ({ first, last }: LineSpan): CellRange => ({
  top: first,
  left: 0,
  bottom: last,
  right: MAX_COLS - 1,
});

const createPlaces = (): TextPlaces => {
  const texts: NuiTableWrappedText[] = [];
  const places = new Map<string, number>();
  const styles = new Map<NuiTableCellStyle | undefined, number>();
  let chars = 0;

  const styleKey = (style: NuiTableCellStyle | undefined): number => {
    const known = styles.get(style) ?? styles.size;

    styles.set(style, known);
    return known;
  };

  return {
    texts,
    chars: () => chars,
    place: (text, width, style) => {
      const key = `${String(width)}:${String(styleKey(style))}:${text}`;
      const known = places.get(key);

      if (known !== undefined) {
        return known;
      }

      chars += text.length;
      places.set(key, texts.length);
      texts.push({ text, width, style });
      return texts.length - 1;
    },
  };
};

const createScan = (
  { book, sheet, cells }: RowFitOptions,
  fontOf: (decoration: number) => CellFont,
  blocks: readonly LineSpan[],
): RowScan => {
  const needs = new Map<number, number>();
  const wrapped: WrappedCell[] = [];
  const places = createPlaces();
  const merges = mergesByBlock(sheet.layout.merges, blocks);
  const plain = plainRow(book);
  const { width } = lineSizesOf(sheet);
  let styled = 0;
  let valued = 0;
  let filled = false;

  const need = (row: number, points: number): void => {
    filled = true;

    if (points <= plain) {
      return;
    }

    needs.set(row, Math.max(needs.get(row) ?? 0, points));
  };

  const isFull = (): boolean =>
    valued >= FIT_CELLS || places.texts.length >= FIT_TEXTS || places.chars() >= FIT_CHARS;

  const readStyles = (block: LineSpan, isCovered: IsCovered): void => {
    sheet.layout.rows.forEachIn(block.first, block.last, (row, { style }) => {
      if (style === undefined) {
        return;
      }

      need(row, fontOf(style.decoration).points);
    });

    sheet.decorations.forEachInRange(rowsOf(block), (row, col, decoration) => {
      styled += 1;

      if (width(col) === 0 || isCovered(row, col)) {
        return;
      }

      need(row, fontOf(decoration).points);
    });
  };

  const wrappedAt = (row: number, col: number, points: number): WrappedCell => {
    const look = cells.lookAt(row, col);
    const room = Math.max(LEAST_COLUMN_WIDTH, width(col));

    return { row, points, text: places.place(look?.text ?? '', room, look?.style) };
  };

  const readValues = (block: LineSpan, isCovered: IsCovered): number => {
    const found: WrappedCell[] = [];
    let reached = block.last;

    sheet.cells.forEachInRange(rowsOf(block), (row, col, value) => {
      if (row > reached) {
        return;
      }
      if (isFull()) {
        reached = row - 1;
        return;
      }

      valued += 1;

      if (value.kind === CellValueKind.Empty || width(col) === 0 || isCovered(row, col)) {
        return;
      }

      const { points, wrap } = fontOf(decorationIdAt(sheet, row, col));

      need(row, points);

      if (!wrap || value.kind !== CellValueKind.String) {
        return;
      }

      found.push(wrappedAt(row, col, points));
    });

    for (const cell of found) {
      if (cell.row > reached) {
        continue;
      }

      wrapped.push(cell);
    }
    return reached;
  };

  return {
    needs,
    isFilled: () => filled,
    wrapped,
    texts: places.texts,
    read: (block) => {
      if (isFull() || styled + valued >= FIT_CELLS) {
        return block.first - 1;
      }

      const isCovered = coveredIn(merges.get(blockOf(block.first)) ?? NO_MERGES, block);

      readStyles(block, isCovered);

      const reached = readValues(block, isCovered);

      for (let row = reached + 1; row <= block.last; row += 1) {
        needs.delete(row);
      }
      return reached;
    },
  };
};

const growWrapped = ({ needs, wrapped, texts }: RowScan, wrappedSizes: WrapMeasure): void => {
  const sizes = texts.length === 0 ? undefined : wrappedSizes(texts);

  if (sizes === undefined) {
    return;
  }

  wrapped.forEach(({ row, points, text }) => {
    const size = sizes[text];

    if (size === undefined || size.lines === 1) {
      return;
    }

    needs.set(
      row,
      Math.max(
        needs.get(row) ?? 0,
        size.lines * points,
        pixelsToPoints(Math.ceil(size.height) + GRID_LINE),
      ),
    );
  });
};

const isHidden = (sheet: Sheet, row: number): boolean =>
  sheet.layout.rows.get(row)?.hidden === true;

const usualRow = (own: number, plain: number, ofColumns: number, whole: boolean): UsualRow => {
  if (ofColumns > plain) {
    return { usual: whole ? ofColumns : own, least: ofColumns };
  }

  const usual = whole ? Math.min(own, plain) : own;

  return { usual, least: Math.min(usual, plain) };
};

const rowsToFit = (
  { sheet, whole }: RowFitOptions,
  done: readonly LineSpan[],
  needs: ReadonlyMap<number, number>,
  { usual, least }: UsualRow,
): Set<number> => {
  const rows = new Set(needs.keys());
  const isEvery = !whole && least !== usual;

  for (const { first, last } of done) {
    if (isEvery) {
      for (let row = first; row <= last; row += 1) {
        rows.add(row);
      }

      continue;
    }

    sheet.layout.rows.forEachIn(first, last, (row, { size }) => {
      if (size === undefined) {
        return;
      }

      rows.add(row);
    });
  }
  return rows;
};

export const autofitRows = (options: RowFitOptions, spans: readonly LineSpan[]): RowFit => {
  const { book, sheet, whole } = options;
  const blocks = blocksOf(spans, options.near);
  const fontOf = createFonts(book);
  const scan = createScan(options, fontOf, blocks);
  const heights = new Map<number, number | undefined>();
  const skipped: LineSpan[] = [];
  const done: LineSpan[] = [];

  for (const block of blocks) {
    const reached = scan.read(block);

    for (const span of spanOf(block.first, reached)) {
      done.push(span);
    }
    for (const span of spanOf(reached + 1, block.last)) {
      skipped.push(span);
    }
  }

  growWrapped(scan, options.wrappedSizes);

  const rowOf = usualRow(
    sheet.layout.defaults.rowHeight ?? DEFAULT_ROW_POINTS,
    plainRow(book),
    columnRow(sheet, fontOf),
    whole && skipped.length === 0,
  );

  rowsToFit(options, done, scan.needs, rowOf).forEach((row) => {
    if (isHidden(sheet, row)) {
      return;
    }

    const height = Math.min(TALLEST_ROW, Math.max(rowOf.least, scan.needs.get(row) ?? 0));

    heights.set(row, height === rowOf.usual ? undefined : height);
  });

  return { heights, usual: rowOf.usual, filled: scan.isFilled(), skipped };
};

const holds = (spans: readonly LineSpan[], row: number): boolean =>
  spans.some((span) => row >= span.first && row <= span.last);

export const rowsFitted = (layout: SheetLayout, whole: boolean, fit: RowFit): SheetLayout => {
  if (!whole) {
    return { ...layout, rows: withLineSizes(layout.rows, fit.heights, false) };
  }

  const sizes = new Map(fit.heights);
  const own = layout.defaults.rowHeight ?? DEFAULT_ROW_POINTS;

  layout.rows.forEach((row, { size, hidden }) => {
    if (size === undefined || hidden || sizes.has(row) || holds(fit.skipped, row)) {
      return;
    }

    sizes.set(row, undefined);
  });

  return {
    ...layout,
    rows: withLineSizes(layout.rows, sizes, false),
    defaults: own === fit.usual ? layout.defaults : { ...layout.defaults, rowHeight: fit.usual },
  };
};
