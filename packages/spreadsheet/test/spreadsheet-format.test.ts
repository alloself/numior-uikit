import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';
import {
  StyleChangeKind,
  TextMark,
  createWorkbook,
  numberValue,
  textValue,
  type CellRange,
  type StyleChange,
  type Workbook,
} from '../src/core';
import { SpreadsheetDriver } from './drivers/spreadsheet';
import { stubPopovers } from './support/top-layer';

const mounted: SpreadsheetDriver[] = [];

const restorers: Array<() => void> = [];

const BLOCK: CellRange = { top: 0, left: 0, bottom: 1, right: 1 };

const planBook = (): Workbook => {
  const book = createWorkbook();
  const sheet = book.addSheet('Plan');

  sheet.cells.set(0, 0, textValue('Total'));
  sheet.cells.set(0, 1, numberValue(0.5));
  sheet.cells.set(1, 0, numberValue(3));
  return book;
};

const open = (book: Workbook, readonly = false): SpreadsheetDriver => {
  const driver = SpreadsheetDriver.mount({ book, readonly, label: 'Book' });

  mounted.push(driver);
  return driver;
};

const selectBlock = async (driver: SpreadsheetDriver): Promise<void> => {
  await driver.select({ active: { row: 0, col: 0 }, ranges: [BLOCK] });
  await driver.focus(1, 0);
};

beforeEach(() => {
  restorers.push(stubPopovers());
});

afterEach(() => {
  for (const driver of mounted.splice(0)) {
    driver.unmount();
  }

  for (const restore of restorers.splice(0)) {
    restore();
  }
});

describe('NuiSpreadsheet cell format', () => {
  it('turns bold on for the selection with Ctrl+B, says so, and off again with the next Ctrl+B', async () => {
    const driver = open(planBook());

    await selectBlock(driver);
    await driver.press('b', { ctrl: true });

    expect(driver.cellLook(1, 0)).toEqual(['bold']);
    expect(driver.cellLook(2, 1)).toEqual(['bold']);
    expect(driver.cellLook(3, 0)).toEqual([]);
    expect(driver.announcement).toBe('Bold on');
    expect(driver.changes).toHaveLength(1);

    await driver.press('b', { ctrl: true });

    expect(driver.cellLook(1, 0)).toEqual([]);
    expect(driver.announcement).toBe('Bold off');
  });

  it('marks italic, underline and strikethrough from the keys and takes them back with one undo each', async () => {
    const driver = open(planBook());

    await driver.focus(1, 0);
    await driver.press('i', { ctrl: true });
    await driver.press('u', { ctrl: true });
    await driver.press('5', { ctrl: true });

    expect(driver.cellLook(1, 0)).toEqual(['italic', 'underline', 'strike']);

    await driver.press('z', { ctrl: true });

    expect(driver.cellLook(1, 0)).toEqual(['italic', 'underline']);
  });

  it('keeps Ctrl+B away from the browser but leaves it alone in the formula bar', async () => {
    const driver = open(planBook());

    await driver.focus(1, 0);

    expect(await driver.leavesToBrowser('b', { ctrl: true })).toBe(false);

    await driver.focusFormula();

    expect(await driver.leavesToBrowser('b', { ctrl: true })).toBe(true);
    expect(driver.changes).toHaveLength(1);
  });

  it('changes nothing in a read-only sheet and offers no format item', async () => {
    const driver = open(planBook(), true);

    await driver.focus(1, 0);
    await driver.press('b', { ctrl: true });
    await driver.press('1', { ctrl: true });
    await driver.openCellFormatFromApp();

    expect(driver.formatOpen).toBe(false);

    await driver.openCellMenu(1, 0);

    expect(driver.cellLook(1, 0)).toEqual([]);
    expect(driver.changes).toHaveLength(0);
    expect(driver.cellMenuItems).not.toContain('Format cells…');

    expect(
      await driver.formatCellsFromApp({
        kind: StyleChangeKind.Mark,
        mark: TextMark.Bold,
        on: true,
      }),
    ).toBe(false);
  });

  it('formats the selection from an app toolbar and answers false when nothing changes', async () => {
    const driver = open(planBook());

    const bold = {
      kind: StyleChangeKind.Mark,
      mark: TextMark.Bold,
      on: true,
    } satisfies StyleChange;

    await selectBlock(driver);

    expect(await driver.formatCellsFromApp(bold)).toBe(true);
    expect(driver.cellLook(2, 1)).toEqual(['bold']);
    expect(await driver.formatCellsFromApp(bold)).toBe(false);
    expect(driver.changes).toHaveLength(1);

    await driver.openCellFormatFromApp();

    expect(driver.formatOpen).toBe(true);
    expect(driver.formatPressed).toEqual(['Bold']);
  });

  it('opens the format panel from the cell menu with the look of the active cell', async () => {
    const driver = open(planBook());

    await driver.focus(1, 0);
    await driver.press('b', { ctrl: true });
    await driver.openCellMenu(1, 0);

    expect(driver.cellMenuItems).toContain('Format cells…');
    expect(driver.cellMenuShortcuts).toContain('Ctrl+1');

    await driver.chooseCellMenuItem('Format cells…');

    expect(driver.formatOpen).toBe(true);
    expect(driver.formatLabel).toBe('Format cells');
    expect(driver.formatPressed).toEqual(['Bold']);
    expect(driver.numberFormat).toBe('General');
  });

  it('applies the panel buttons to the whole selection and shows the new state', async () => {
    const driver = open(planBook());

    await selectBlock(driver);
    await driver.openCellFormat(1, 0);
    await driver.pressFormatButton('Italic');
    await driver.pressFormatButton('Center');

    expect(driver.cellLook(2, 1)).toEqual(['italic']);
    expect(driver.formatPressed).toEqual(['Italic', 'Center']);

    await driver.pressFormatButton('Center');

    expect(driver.formatPressed).toEqual(['Italic']);
    expect(driver.changes).toHaveLength(3);
  });

  it('shows a number in the chosen format', async () => {
    const driver = open(planBook());

    await driver.focus(1, 1);
    await driver.openCellFormat(1, 1);
    await driver.chooseNumberFormat('Percentage');

    expect(driver.text(1, 1)).toBe('50.00%');
    expect(driver.numberFormat).toBe('Percentage');
  });

  it('opens the panel with Ctrl+1 and returns to the cell when it closes', async () => {
    const driver = open(planBook());

    await driver.focus(2, 0);
    await driver.press('1', { ctrl: true });

    expect(driver.formatOpen).toBe(true);

    await driver.closeCellFormat();

    expect(driver.formatOpen).toBe(false);
    expect(driver.focusedCell).toEqual({ row: 2, col: 0 });
  });

  it('closes the panel with Escape and puts focus back on the cell', async () => {
    const driver = open(planBook());

    await driver.focus(3, 0);
    await driver.openCellFormat(3, 0);
    await driver.press('Escape');

    expect(driver.formatOpen).toBe(false);
    expect(driver.focusedCell).toEqual({ row: 3, col: 0 });
  });
});
