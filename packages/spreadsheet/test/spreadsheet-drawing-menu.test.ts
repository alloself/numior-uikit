import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';
import { installClipboard, type ClipboardStub } from '../../primitives/test/support/clipboard';
import type { SheetDrawing, Workbook } from '../src/core';
import { SpreadsheetDriver } from './drivers/spreadsheet';
import { CHART, PICTURE, SHAPE, anchorsOf, drawnBook } from './support/drawn-book';
import { stubPopovers } from './support/top-layer';

const VECTOR: SheetDrawing = {
  ...PICTURE,
  content: {
    kind: 'picture',
    media: 'xl/media/logo.svg',
    type: 'image/svg+xml',
    bytes: new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'),
  },
};

const mounted: SpreadsheetDriver[] = [];

const restorers: Array<() => void> = [];

let clipboard: ClipboardStub;

const sheetOf = (book: Workbook): SpreadsheetDriver => {
  const driver = SpreadsheetDriver.mount({ book, label: 'Drawings' });

  mounted.push(driver);
  return driver;
};

const useClipboardStub = (api: 'granted' | 'refused'): void => {
  clipboard = installClipboard({ api, legacy: 'refused' });

  restorers.push(() => {
    clipboard.restore();
  });
};

const drawingsIn = (book: Workbook, sheet = 'Sales'): readonly SheetDrawing[] =>
  book.sheet(sheet)?.layout.drawings ?? [];

const chooseFor = async (
  sheet: SpreadsheetDriver,
  drawing: number,
  item: string,
): Promise<void> => {
  await sheet.openDrawingMenu(drawing);
  await sheet.chooseDrawingMenuItem(item);
  await flushPromises();
};

const pasteCopied = async (sheet: SpreadsheetDriver): Promise<void> => {
  await sheet.paste(clipboard.copies.at(-1) ?? '');
};

beforeEach(() => {
  restorers.push(stubPopovers());
  useClipboardStub('granted');
});

afterEach(() => {
  for (const driver of mounted.splice(0)) {
    driver.unmount();
  }

  for (const restore of restorers.splice(0).toReversed()) {
    restore();
  }
});

describe('NuiSpreadsheet drawing menu', () => {
  it('copies a vector picture that the file menu would not insert', async () => {
    const book = drawnBook([VECTOR]);
    const sheet = sheetOf(book);

    await chooseFor(sheet, 0, 'Copy');
    await pasteCopied(sheet);

    expect(drawingsIn(book).map(({ content }) => content)).toEqual([
      VECTOR.content,
      VECTOR.content,
    ]);
  });

  it('pastes a copied chart at the active cell with its size, undo takes the copy away', async () => {
    const book = drawnBook([CHART]);
    const sheet = sheetOf(book);

    await chooseFor(sheet, 0, 'Copy');
    await sheet.enterCell(2, 4);
    await pasteCopied(sheet);

    const [source, copy] = drawingsIn(book);

    expect(source).toEqual(CHART);

    expect(copy).toMatchObject({
      name: 'Sales chart',
      content: CHART.content,
      anchor: { from: { row: 1, col: 4, dx: 0, dy: 0 }, to: { row: 6, col: 7, dx: 0, dy: 0 } },
    });

    expect(copy?.id).not.toBe(CHART.id);
    expect(sheet.selectedDrawings).toEqual([1]);

    await sheet.press('z', { ctrl: true });

    expect(drawingsIn(book)).toEqual([CHART]);
  });

  it('puts every next copy aside from the selected one', async () => {
    const book = drawnBook([PICTURE]);
    const sheet = sheetOf(book);

    await sheet.clickDrawing(0);
    await sheet.press('c', { ctrl: true });
    await flushPromises();
    await pasteCopied(sheet);
    await pasteCopied(sheet);

    expect(anchorsOf(book).slice(1)).toMatchObject([
      { from: { row: 2, col: 4, dx: 24, dy: 2 }, width: 90, height: 30 },
      { from: { row: 3, col: 4, dx: 44, dy: 2 }, width: 90, height: 30 },
    ]);
  });

  it('keeps a drawing selected after a press on its menu and pastes the copy beside it', async () => {
    const book = drawnBook([PICTURE, CHART]);
    const sheet = sheetOf(book);

    await chooseFor(sheet, 0, 'Bring to front');
    await chooseFor(sheet, 1, 'Copy');

    const selected = sheet.selectedDrawings;

    await pasteCopied(sheet);

    expect(selected).toEqual([1]);

    expect(anchorsOf(book).at(-1)).toMatchObject({
      from: { row: 2, col: 4, dx: 24, dy: 2 },
      width: 90,
      height: 30,
    });
  });

  it('gives other apps the picture and its name', async () => {
    const sheet = sheetOf(drawnBook([PICTURE]));

    await chooseFor(sheet, 0, 'Copy');

    expect([clipboard.copies, clipboard.htmls]).toEqual([
      ['Logo'],
      ['<img src="data:image/png;base64,iVBORw==">'],
    ]);
  });

  it('keeps a cut drawing in place until it is pasted and moves it in one step', async () => {
    const book = drawnBook([CHART, PICTURE]);
    const sheet = sheetOf(book);

    await chooseFor(sheet, 1, 'Cut');

    expect([sheet.cutDrawings, sheet.selectedDrawings, anchorsOf(book)]).toEqual([
      [1],
      [],
      [CHART.anchor, PICTURE.anchor],
    ]);

    await sheet.enterCell(4, 2);
    await pasteCopied(sheet);

    expect(sheet.cutDrawings).toEqual([]);

    expect(drawingsIn(book)).toEqual([
      CHART,
      { ...PICTURE, anchor: { ...PICTURE.anchor, from: { row: 3, col: 2, dx: 0, dy: 0 } } },
    ]);

    await sheet.press('z', { ctrl: true });

    expect(drawingsIn(book)).toEqual([CHART, PICTURE]);
  });

  it('moves a cut drawing to another sheet in one undoable step', async () => {
    const book = drawnBook([CHART]);

    book.addSheet('Summary');

    const sheet = sheetOf(book);

    await chooseFor(sheet, 0, 'Cut');
    await sheet.openTab('Summary');
    await sheet.enterCell(1, 1);
    await pasteCopied(sheet);

    expect([drawingsIn(book), drawingsIn(book, 'Summary')]).toMatchObject([
      [],
      [{ name: 'Sales chart', content: CHART.content, anchor: { from: { row: 0, col: 1 } } }],
    ]);

    await sheet.press('z', { ctrl: true });

    expect([drawingsIn(book), drawingsIn(book, 'Summary')]).toEqual([[CHART], []]);
  });

  it('pastes a cut drawing again after its move to another sheet was undone', async () => {
    const book = drawnBook([CHART]);

    book.addSheet('Summary');

    const sheet = sheetOf(book);

    await chooseFor(sheet, 0, 'Cut');
    await sheet.openTab('Summary');
    await sheet.enterCell(1, 1);
    await pasteCopied(sheet);
    await sheet.press('z', { ctrl: true });
    await sheet.openTab('Summary');
    await sheet.enterCell(3, 2);
    await pasteCopied(sheet);

    expect([drawingsIn(book), drawingsIn(book, 'Summary')]).toMatchObject([
      [CHART],
      [{ content: CHART.content, anchor: { from: { row: 2, col: 2 } } }],
    ]);
  });

  it('takes a cut back with Escape and still pastes a copy', async () => {
    const book = drawnBook([PICTURE]);
    const sheet = sheetOf(book);

    await sheet.clickDrawing(0);
    await sheet.press('x', { ctrl: true });
    await flushPromises();

    expect(sheet.cutDrawings).toEqual([0]);

    await sheet.press('Escape');
    await pasteCopied(sheet);

    expect([sheet.cutDrawings, drawingsIn(book).length, drawingsIn(book)[0]]).toEqual([
      [],
      2,
      PICTURE,
    ]);
  });

  it('pastes a copied picture whose original is gone and says a copied chart is gone', async () => {
    const book = drawnBook([PICTURE, CHART]);
    const sheet = sheetOf(book);

    await chooseFor(sheet, 0, 'Copy');
    await chooseFor(sheet, 0, 'Delete');
    await sheet.enterCell(1, 1);
    await pasteCopied(sheet);

    expect(drawingsIn(book).map((drawing) => drawing.name)).toEqual(['Sales chart', 'Logo']);

    await chooseFor(sheet, 0, 'Copy');
    await chooseFor(sheet, 0, 'Delete');
    await sheet.enterCell(1, 1);
    await pasteCopied(sheet);

    expect(drawingsIn(book).map((drawing) => drawing.name)).toEqual(['Logo']);
    expect(sheet.note).toBe('The chart you copied is no longer in the book');
    expect(sheet.text(1, 1)).toBe('Amount');
  });

  it('pastes the cells when cells were copied after the drawing', async () => {
    const book = drawnBook([PICTURE]);
    const sheet = sheetOf(book);

    await chooseFor(sheet, 0, 'Copy');
    await sheet.enterCell(2, 0);
    await sheet.press('c', { ctrl: true });
    await flushPromises();
    await sheet.enterCell(5, 0);
    await pasteCopied(sheet);

    expect([sheet.text(5, 0), drawingsIn(book).length]).toEqual(['Pen', 1]);
  });

  it('pastes a copied drawing from the menu of a cell', async () => {
    const book = drawnBook([PICTURE]);
    const sheet = sheetOf(book);

    await chooseFor(sheet, 0, 'Copy');
    await sheet.enterCell(5, 1);
    await sheet.openCellMenu(5, 1);
    await sheet.chooseCellMenuItem('Paste');
    await flushPromises();

    expect(anchorsOf(book)[1]).toMatchObject({ from: { row: 4, col: 1, dx: 0, dy: 0 } });
    expect(sheet.text(5, 1)).toBe('');
  });

  it('copies no object the sheet cannot draw and says why', async () => {
    const sheet = sheetOf(drawnBook([SHAPE, PICTURE]));

    await sheet.clickDrawing(0);
    await sheet.press('c', { ctrl: true });

    expect([clipboard.copies, sheet.note]).toEqual([
      [],
      'The sheet cannot draw this object, so it cannot copy it: Arrow',
    ]);

    await sheet.press('x', { ctrl: true });

    expect([sheet.selectedDrawings, sheet.cutDrawings]).toEqual([[0], []]);

    await sheet.openDrawingMenu(0);

    expect(sheet.drawingMenuDisabled).toEqual(['Cut', 'Copy', 'Send to back']);
  });

  it('says that the browser did not allow copying and marks nothing as cut', async () => {
    useClipboardStub('refused');

    const sheet = sheetOf(drawnBook([PICTURE]));

    await chooseFor(sheet, 0, 'Cut');

    expect([sheet.cutDrawings, sheet.note]).toEqual([
      [],
      'The browser did not allow copying to the clipboard',
    ]);
  });

  it('brings a drawing to the front and sends it to the back, a step each', async () => {
    const book = drawnBook([PICTURE, SHAPE, CHART]);
    const sheet = sheetOf(book);

    await chooseFor(sheet, 0, 'Bring to front');

    expect([sheet.drawingKinds, sheet.selectedDrawings]).toEqual([
      ['foreign', 'chart', 'picture'],
      [2],
    ]);

    await chooseFor(sheet, 1, 'Send to back');

    expect(sheet.drawingKinds).toEqual(['chart', 'foreign', 'picture']);

    await sheet.openDrawingMenu(0);

    expect(sheet.drawingMenuDisabled).toEqual(['Send to back']);

    await sheet.press('Escape');
    await sheet.enterCell(1, 1);
    await sheet.press('z', { ctrl: true });
    await sheet.press('z', { ctrl: true });

    expect([sheet.drawingKinds, drawingsIn(book)]).toEqual([
      ['picture', 'foreign', 'chart'],
      [PICTURE, SHAPE, CHART],
    ]);
  });

  it('changes no drawing once the book has become read-only', async () => {
    const book = drawnBook([PICTURE, CHART]);
    const sheet = sheetOf(book);

    await sheet.clickDrawing(0);
    await sheet.show({ readonly: true });
    await sheet.press('Delete');
    await sheet.press('ArrowDown');

    expect([sheet.selectedDrawings, drawingsIn(book)]).toEqual([[], [PICTURE, CHART]]);
  });

  it('puts a new drawing above the one brought to the front', async () => {
    const book = drawnBook([PICTURE, SHAPE]);
    const sheet = sheetOf(book);

    await chooseFor(sheet, 0, 'Bring to front');
    await sheet.insertChart(2, 1, 'Bar');

    expect(sheet.drawingKinds).toEqual(['foreign', 'picture', 'chart']);
  });
});
