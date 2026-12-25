import { describe, expect, it } from 'vite-plus/test';
import type { NuiTableWrappedText } from '@numior/table';
import {
  MAX_ROWS,
  createWorkbook,
  lineLayoutsOf,
  numberValue,
  textValue,
  withLineSizes,
  type CellDecoration,
  type LineLayout,
  type Sheet,
  type Workbook,
} from '../src/core';
import { LEAST_COLUMN_WIDTH, sheetCells } from '../src/sheet/sheet-cells';
import type { SheetCells } from '../src/sheet/sheet.types';
import type { LineSpan } from '../src/sheet/sheet-line-spans';
import {
  FIT_CELLS,
  FIT_TEXTS,
  autofitRows,
  rowsFitted,
  type RowFit,
} from '../src/sheet/sheet-row-fit';

interface FitWish {
  readonly near?: LineSpan;
  readonly whole?: boolean;
  readonly linePixels?: number;
  readonly lookAt?: SheetCells['lookAt'];
}

interface Fitting {
  readonly book: Workbook;
  readonly sheet: Sheet;
  readonly asked: (readonly NuiTableWrappedText[])[];
  fit(rows: LineSpan, wish?: FitWish): RowFit;
}

const LINE_CHARS = 10;

const LINE = 15;

const LINE_PIXELS = 16;

const WRAP: CellDecoration = { alignment: { wrap: true } };

const HIDDEN: LineLayout = {
  size: undefined,
  custom: false,
  hidden: true,
  level: 0,
  collapsed: false,
  style: undefined,
  extra: [],
};

const linesOf = (text: string): number =>
  text
    .split('\n')
    .reduce((count, line) => count + Math.max(1, Math.ceil(line.length / LINE_CHARS)), 0);

const openFitting = (): Fitting => {
  const book = createWorkbook();
  const sheet = book.addSheet('Notes');
  const asked: (readonly NuiTableWrappedText[])[] = [];

  return {
    book,
    sheet,
    asked,
    fit: (span, { near, whole = false, linePixels = LINE_PIXELS, lookAt } = {}) =>
      autofitRows(
        {
          book,
          sheet,
          cells: { lookAt: lookAt ?? sheetCells({ book, sheet }).lookAt },
          near,
          whole,
          wrappedSizes: (texts) => {
            asked.push(texts);

            return texts.map(({ text }) => {
              const lines = linesOf(text);

              return { lines, height: lines * linePixels };
            });
          },
        },
        [span],
      ),
  };
};

const write = (
  { book, sheet }: Fitting,
  row: number,
  text: string,
  decoration: CellDecoration = {},
): void => {
  sheet.cells.set(row, 0, textValue(text));
  sheet.decorations.set(row, 0, book.decorations.id(decoration));
};

const rows = (first: number, last: number): LineSpan => ({ first, last });

const heightsOf = (fit: RowFit, first: number, last: number): readonly (number | undefined)[] =>
  Array.from({ length: last - first + 1 }, (_, index) => fit.heights.get(first + index));

const skippedRows = (fit: RowFit): number =>
  fit.skipped.reduce((count, span) => count + span.last - span.first + 1, 0);

const withDefault = ({ sheet }: Fitting, rowHeight: number): void => {
  sheet.layout = { ...sheet.layout, defaults: { ...sheet.layout.defaults, rowHeight } };
};

describe('row height by content', () => {
  it('gives a row the lines of its wrapped text and leaves the usual height to the others', () => {
    const fitting = openFitting();

    write(fitting, 0, 'Order');
    write(fitting, 1, 'The order waits for a truck', WRAP);
    write(fitting, 2, 'The order waits for a truck');
    write(fitting, 3, 'One\nTwo', WRAP);
    write(fitting, 4, 'One\nTwo');

    const fit = fitting.fit(rows(0, 5));

    expect(heightsOf(fit, 0, 5)).toEqual([
      undefined,
      3 * LINE,
      undefined,
      2 * LINE,
      undefined,
      undefined,
    ]);

    expect([fit.filled, fit.skipped]).toEqual([true, []]);
  });

  it.each([
    [8, undefined],
    [11, undefined],
    [12, 15.75],
    [14, 18.75],
    [16, 21],
    [18, 23.25],
    [20, 26.25],
    [24, 31.5],
    [28, 36],
    [36, 46.5],
    [48, 61.5],
    [72, 92.25],
  ])('fits a font of %d points as Excel does', (size, height) => {
    const fitting = openFitting();

    write(fitting, 0, 'Order', { font: { size } });

    expect(heightsOf(fitting.fit(rows(0, 0)), 0, 0)).toEqual([height]);
  });

  it('counts the font of an empty cell and of the row itself', () => {
    const fitting = openFitting();
    const large = fitting.book.decorations.id({ font: { size: 28 } });

    fitting.sheet.decorations.set(0, 3, large);

    fitting.sheet.layout = {
      ...fitting.sheet.layout,
      rows: lineLayoutsOf([
        [1, { ...HIDDEN, hidden: false, style: { format: 0, decoration: large } }],
      ]),
    };

    expect(heightsOf(fitting.fit(rows(0, 2)), 0, 2)).toEqual([36, 36, undefined]);
  });

  it('counts the font of a whole column for every row, the empty ones too', () => {
    const fitting = openFitting();
    const { book, sheet } = fitting;
    const large = book.decorations.id({ font: { size: 28 } });

    write(fitting, 0, 'Order');

    sheet.layout = {
      ...sheet.layout,
      cols: lineLayoutsOf([
        [2, { ...HIDDEN, hidden: false, style: { format: 0, decoration: large } }],
      ]),
    };

    const chosen = fitting.fit(rows(0, 1));
    const layout = rowsFitted(sheet.layout, true, fitting.fit(rows(0, 1), { whole: true }));

    expect(heightsOf(chosen, 0, 1)).toEqual([36, 36]);
    expect([layout.rows.get(0)?.size, layout.defaults.rowHeight]).toEqual([undefined, 36]);
  });

  it('leaves out merged cells, hidden columns, hidden rows and wrapped numbers', () => {
    const fitting = openFitting();
    const wrap = fitting.book.decorations.id(WRAP);

    write(fitting, 0, 'The order waits for a truck', WRAP);
    write(fitting, 1, 'The order waits for a truck', WRAP);
    fitting.sheet.cells.set(2, 1, textValue('The order waits for a truck'));
    fitting.sheet.decorations.set(2, 1, wrap);
    fitting.sheet.cells.set(3, 0, numberValue(12_345_678_901));
    fitting.sheet.decorations.set(3, 0, wrap);

    fitting.sheet.layout = {
      ...fitting.sheet.layout,
      rows: lineLayoutsOf([[1, HIDDEN]]),
      cols: lineLayoutsOf([[1, HIDDEN]]),
      merges: [{ top: 0, left: 0, bottom: 0, right: 1 }],
    };

    expect(heightsOf(fitting.fit(rows(0, 3)), 0, 3)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('leaves out the cells of a merge that spans many rows and counts the ones beside it', () => {
    const fitting = openFitting();
    const { book, sheet } = fitting;
    const large = book.decorations.id({ font: { size: 28 } });

    sheet.decorations.set(1000, 0, large);
    sheet.decorations.set(1001, 1, large);
    sheet.layout = { ...sheet.layout, merges: [{ top: 1, left: 0, bottom: 1200, right: 0 }] };

    expect(heightsOf(fitting.fit(rows(0, 1500)), 1000, 1001)).toEqual([undefined, 36]);
  });

  it('measures a narrow column at the width it is shown with', () => {
    const fitting = openFitting();

    write(fitting, 0, '12-34', WRAP);

    fitting.sheet.layout = {
      ...fitting.sheet.layout,
      cols: lineLayoutsOf([[0, { ...HIDDEN, hidden: false, size: 2 }]]),
    };

    fitting.fit(rows(0, 0));

    expect(fitting.asked[0]?.map(({ width }) => width)).toEqual([LEAST_COLUMN_WIDTH]);
  });

  it('gives a row the place its text takes on the sheet where Excel would give less', () => {
    const fitting = openFitting();

    fitting.book.decorations.defaultFont = { size: 8 };
    write(fitting, 0, 'One\nTwo\nThree\nFour', WRAP);

    const [height = 0] = heightsOf(fitting.fit(rows(0, 0)), 0, 0);

    expect((height * 96) / 72).toBeGreaterThan(4 * LINE_PIXELS);
  });

  it('stops at the tallest row Excel allows', () => {
    const fitting = openFitting();

    write(fitting, 0, 'Order '.repeat(200), WRAP);

    expect(heightsOf(fitting.fit(rows(0, 0)), 0, 0)).toEqual([409.5]);
  });

  it('gives a row its natural height under a taller usual one', () => {
    const fitting = openFitting();

    withDefault(fitting, 30);
    write(fitting, 0, 'Order');
    write(fitting, 1, 'The order truck', WRAP);

    expect(heightsOf(fitting.fit(rows(0, 2)), 0, 2)).toEqual([LINE, undefined, LINE]);
  });

  it('returns the whole sheet to the natural height and drops the sizes of its other rows', () => {
    const fitting = openFitting();
    const { sheet } = fitting;

    write(fitting, 0, 'Order');
    write(fitting, 1, 'The order truck', WRAP);

    sheet.layout = {
      ...sheet.layout,
      rows: withLineSizes(
        sheet.layout.rows,
        new Map([
          [0, 60],
          [40, 60],
        ]),
      ),
      defaults: { ...sheet.layout.defaults, rowHeight: 30 },
    };

    const layout = rowsFitted(sheet.layout, true, fitting.fit(rows(0, 1), { whole: true }));

    expect([0, 1, 40].map((row) => layout.rows.get(row)?.size)).toEqual([
      undefined,
      2 * LINE,
      undefined,
    ]);

    expect(layout.defaults.rowHeight).toBe(LINE);
    expect(layout.rows.get(1)?.custom).toBe(false);
  });

  it('measures one text of a column once', () => {
    const fitting = openFitting();

    write(fitting, 0, 'The order waits', WRAP);
    write(fitting, 1, 'The order waits', WRAP);
    write(fitting, 2, 'The order is on its way', WRAP);

    expect(heightsOf(fitting.fit(rows(0, 2)), 0, 2)).toEqual([2 * LINE, 2 * LINE, 3 * LINE]);

    expect(fitting.asked.map((texts) => texts.map(({ text }) => text))).toEqual([
      ['The order waits', 'The order is on its way'],
    ]);
  });

  it('measures one text again where a rule of the sheet gives it another look', () => {
    const fitting = openFitting();
    const plain = {};
    const bold = { style: { 'font-weight': '700' } };

    write(fitting, 0, 'The order waits', WRAP);
    write(fitting, 1, 'The order waits', WRAP);
    write(fitting, 2, 'The order waits', WRAP);

    fitting.fit(rows(0, 2), {
      lookAt: (row) => ({ text: 'The order waits', style: row === 1 ? bold : plain }),
    });

    expect(fitting.asked[0]?.map(({ style }) => style)).toEqual([plain, bold]);
  });

  it('measures the rows on screen first and keeps the height of the rows it has not reached', () => {
    const fitting = openFitting();
    const last = FIT_TEXTS + 600;

    for (let row = 0; row <= last; row += 1) {
      write(fitting, row, `The order ${String(row)} waits`, WRAP);
    }

    const fit = fitting.fit(rows(0, last), { near: rows(last - 10, last) });

    expect([fit.heights.has(last), fit.heights.has(0)]).toEqual([true, true]);
    expect([fit.heights.size, skippedRows(fit)]).toEqual([FIT_TEXTS, last + 1 - FIT_TEXTS]);
  });

  it('fits every row it has read whole when the texts run out in the middle of a block', () => {
    const fitting = openFitting();
    const wrap = fitting.book.decorations.id(WRAP);

    for (let row = 0; row < 300; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        fitting.sheet.cells.set(row, col, textValue(`The order ${String(row)}-${String(col)}`));
        fitting.sheet.decorations.set(row, col, wrap);
      }
    }

    const fit = fitting.fit(rows(0, 299), { near: rows(0, 30) });

    expect(fit.skipped).toEqual([rows(FIT_TEXTS / 8, 299)]);
    expect(heightsOf(fit, 249, 250)).toEqual([2 * LINE, undefined]);
  });

  it('keeps the usual height of the sheet when it has not reached every row', () => {
    const fitting = openFitting();
    const last = FIT_TEXTS + 600;

    withDefault(fitting, 60);

    for (let row = 0; row <= last; row += 1) {
      write(fitting, row, `The order ${String(row)} waits`, WRAP);
    }

    const fit = fitting.fit(rows(0, last), { whole: true });
    const layout = rowsFitted(fitting.sheet.layout, true, fit);

    expect(layout.defaults.rowHeight).toBe(60);
    expect([0, last].map((row) => layout.rows.get(row)?.size)).toEqual([2 * LINE, undefined]);
  });

  it('keeps the height of a hidden row when the whole sheet is fitted', () => {
    const fitting = openFitting();
    const { sheet } = fitting;

    write(fitting, 0, 'Order');

    sheet.layout = {
      ...sheet.layout,
      rows: lineLayoutsOf([[1, { ...HIDDEN, size: 60, custom: true }]]),
    };

    const layout = rowsFitted(sheet.layout, true, fitting.fit(rows(0, 2), { whole: true }));

    expect(layout.rows.get(1)?.size).toBe(60);
  });

  it('names only the rows with content, however far apart they are', () => {
    const fitting = openFitting();

    write(fitting, 0, 'The order waits', WRAP);
    write(fitting, MAX_ROWS - 1, 'The order waits', WRAP);

    const fit = fitting.fit(rows(0, MAX_ROWS - 1), { whole: true });

    expect([...fit.heights]).toEqual([
      [0, 2 * LINE],
      [MAX_ROWS - 1, 2 * LINE],
    ]);
  });

  it('visits a limited number of cells', () => {
    const fitting = openFitting();

    for (let row = 0; row < 1100; row += 1) {
      for (let col = 0; col < 200; col += 1) {
        fitting.sheet.cells.set(row, col, numberValue(row));
      }
    }

    const fit = fitting.fit(rows(0, 1099));

    expect(1100 * 200).toBeGreaterThan(FIT_CELLS);
    expect(fit.skipped).toEqual([rows(FIT_CELLS / 200, 1023), rows(1024, 1099)]);
  });
});
