import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';
import { installTextLines, type TextLines } from '../../table/test/harness/text-lines';
import {
  MAX_COLS,
  MAX_ROWS,
  createWorkbook,
  textValue,
  type CellDecoration,
  type Sheet,
  type Workbook,
} from '../src/core';
import { FIT_TEXTS } from '../src/sheet/sheet-row-fit';
import { SpreadsheetDriver } from './drivers/spreadsheet';

const TITLE = 'Quarterly revenue';

const WRAP: CellDecoration = { alignment: { wrap: true } };

const mounted: SpreadsheetDriver[] = [];

const salesOf = (book: Workbook): Sheet => {
  const sheet = book.sheet('Sales');

  if (sheet === undefined) {
    throw new Error('Sales is missing');
  }
  return sheet;
};

const write = (
  book: Workbook,
  row: number,
  text: string,
  decoration: CellDecoration = WRAP,
): void => {
  const sales = salesOf(book);

  sales.cells.set(row, 1, textValue(text));
  sales.decorations.set(row, 1, book.decorations.id(decoration));
};

const salesBook = (): Workbook => {
  const book = createWorkbook();

  book.addSheet('Sales');
  write(book, 1, TITLE);
  write(book, 2, 'Large', { font: { size: 28 } });
  return book;
};

const open = async (book: Workbook, readonly = false): Promise<SpreadsheetDriver> => {
  const driver = SpreadsheetDriver.mount({ book, readonly, label: 'Book' });

  mounted.push(driver);
  await driver.settle();
  return driver;
};

const sizesOf = (book: Workbook, rows: readonly number[]): readonly (number | undefined)[] =>
  rows.map((row) => salesOf(book).layout.rows.get(row)?.size);

const wholeRows = (top: number, bottom: number) => ({
  top,
  left: 0,
  bottom,
  right: MAX_COLS - 1,
});

describe('NuiSpreadsheet row height by content', () => {
  let lines: TextLines | undefined;

  beforeEach(() => {
    lines = installTextLines();
  });

  afterEach(() => {
    for (const driver of mounted.splice(0)) {
      driver.unmount();
    }

    lines?.restore();
  });

  it('fits a row to its wrapped text by a double click on the edge of its number and takes it back with Ctrl+Z', async () => {
    const book = salesBook();
    const driver = await open(book);

    await driver.resetRowEdge('2');

    const fitted = [sizesOf(book, [1]), driver.rowHeight('2'), driver.changes.length];
    const told = [driver.announcement, driver.gridAnnouncement];

    await driver.focus(1, 1);
    await driver.press('z', { ctrl: true });

    expect(fitted).toEqual([[30], '40px', 1]);
    expect(told[0]).toBe('The row height fits its content');
    expect(told[1]).not.toContain('height reset');
    expect([sizesOf(book, [1]), driver.rowHeight('2')]).toEqual([[undefined], '']);
  });

  it('leaves the height of a fitted row to the content for Excel', async () => {
    const book = salesBook();
    const driver = await open(book);

    await driver.resetRowEdge('3');

    expect(sizesOf(book, [2])).toEqual([36]);
    expect(salesOf(book).layout.rows.get(2)?.custom).toBe(false);
  });

  it('fits every row of the selection from the menu as one change', async () => {
    const book = salesBook();
    const driver = await open(book);

    await driver.select({
      active: { row: 1, col: 1 },
      ranges: [{ top: 1, left: 1, bottom: 3, right: 1 }],
    });

    await driver.openCellMenu(2, 1);
    await driver.chooseCellMenuItem('Fit row height');

    expect(sizesOf(book, [1, 2, 3])).toEqual([30, 36, undefined]);
    expect(driver.changes).toHaveLength(1);
  });

  it('returns a row without content to the usual height', async () => {
    const book = salesBook();
    const driver = await open(book);

    await driver.dragRowEdge('5', 24);
    await driver.resetRowEdge('5');

    expect([sizesOf(book, [4]), driver.rowHeight('5')]).toEqual([[undefined], '']);
    expect(driver.announcement).toBe('Row height reset');
  });

  it('fits the whole sheet and returns its other rows to the usual height', async () => {
    const book = salesBook();
    const driver = await open(book);

    await driver.dragRowEdge('5', 24);
    await driver.select({ active: { row: 0, col: 0 }, ranges: [wholeRows(0, MAX_ROWS - 1)] });
    await driver.resetRowEdge('1');

    expect(sizesOf(book, [1, 2, 4])).toEqual([30, 36, undefined]);
  });

  it('says so when a sheet has more wrapped texts than it measures at once', async () => {
    const book = salesBook();
    const last = FIT_TEXTS + 1200;

    for (let row = 3; row < last; row += 1) {
      write(book, row, `${TITLE} ${String(row)}`);
    }

    const driver = await open(book);

    await driver.select({ active: { row: 0, col: 0 }, ranges: [wholeRows(0, last)] });
    await driver.resetRowEdge('1');

    expect(sizesOf(book, [1, last - 1])).toEqual([30, undefined]);

    expect(driver.note).toBe(
      'Some rows kept their height: there are too many cells to measure them all',
    );
  });

  it('refuses to fit more rows than one change holds', async () => {
    const book = salesBook();
    const driver = await open(book);

    await driver.select({ active: { row: 0, col: 0 }, ranges: [wholeRows(0, 30_000)] });
    await driver.resetRowEdge('2');

    expect([sizesOf(book, [1]), driver.changes]).toEqual([[undefined], []]);
  });

  it('leaves a book that cannot be changed alone', async () => {
    const book = salesBook();
    const driver = await open(book, true);

    await driver.resetRowEdge('2');

    expect([sizesOf(book, [1]), driver.changes]).toEqual([[undefined], []]);
  });
});
