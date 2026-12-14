import { describe, expect, it } from 'vite-plus/test';
import {
  HorizontalAlign,
  StyleChangeKind,
  TextMark,
  cellLookAt,
  createCalculator,
  createStepCodec,
  createStepper,
  createWorkbook,
  parseCell,
  parseRange,
  restyleSteps,
  type CellRange,
  type StyleChange,
  type StyleColor,
  type Workbook,
  type WorkbookStep,
} from '../src/core';
import { StyleColorKind } from '../src/core/cell.types';
import { readWorkbook, writeWorkbook } from '../src/xlsx';
import { openBook } from './book-harness';

const YELLOW: StyleColor = { kind: StyleColorKind.Rgb, argb: 'FFFFFF00' };

const RED: StyleColor = { kind: StyleColorKind.Rgb, argb: 'FFFF0000' };

const bold = (on: boolean): StyleChange => ({
  kind: StyleChangeKind.Mark,
  mark: TextMark.Bold,
  on,
});

const italic: StyleChange = { kind: StyleChangeKind.Mark, mark: TextMark.Italic, on: true };

const fill = (color: StyleColor | undefined): StyleChange => ({
  kind: StyleChangeKind.Fill,
  color,
});

const format = (code: string): StyleChange => ({ kind: StyleChangeKind.Format, code });

const at = (address: string): { readonly row: number; readonly col: number } => {
  const cell = parseCell(address);

  if (cell === undefined) {
    throw new Error(`${address} is not a cell`);
  }
  return cell;
};

const rangeAt = (address: string): CellRange => {
  const range = parseRange(address);

  if (range === undefined) {
    throw new Error(`${address} is not a range`);
  }
  return range;
};

const openStyles = () => {
  const harness = openBook();
  const sheet = harness.first;

  return {
    ...harness,
    restyle: (change: StyleChange, ...addresses: string[]): readonly WorkbookStep[] => {
      const steps = restyleSteps(harness.book, sheet, addresses.map(rangeAt), change);
      const outcome = harness.history.commit(steps);

      if (!outcome.ok) {
        throw new Error(`The steps were refused: ${outcome.reason}`);
      }
      return steps;
    },
    look: (address: string) => cellLookAt(harness.book, sheet, at(address)),
    ownCells: (): number => sheet.decorations.size,
    columnLook: (address: string) =>
      harness.book.decorations.get(sheet.layout.cols.get(at(address).col)?.style?.decoration ?? 0),
    rowLook: (address: string) =>
      harness.book.decorations.get(sheet.layout.rows.get(at(address).row)?.style?.decoration ?? 0),
  };
};

const rewritten = async (book: Workbook): Promise<Workbook> => {
  const written = await writeWorkbook(book, createCalculator(book));

  if (!written.ok) {
    throw new Error('the workbook was refused');
  }

  const read = await readWorkbook(written.bytes);

  if (read.kind === 'rejected') {
    throw new Error(`the written package was rejected: ${read.reason}`);
  }
  return read.book;
};

describe('cell styles from the sheet', () => {
  it('makes a block bold, keeps the fill each cell had and takes it all back with one undo', () => {
    const book = openStyles();

    book.type('A1', 'Total');
    book.restyle(fill(YELLOW), 'B2');
    book.restyle(bold(true), 'A1:B2');

    expect(book.look('A1')).toMatchObject({ bold: true, fill: undefined });
    expect(book.look('B2')).toMatchObject({ bold: true, fill: YELLOW });
    expect(book.look('C3').bold).toBe(false);

    book.history.undo();

    expect(book.look('A1').bold).toBe(false);
    expect(book.look('B2')).toMatchObject({ bold: false, fill: YELLOW });
  });

  it('takes bold off and leaves no style behind on a cell that had nothing else', () => {
    const book = openStyles();

    book.restyle(bold(true), 'A1');
    book.restyle(bold(false), 'A1');

    expect(book.look('A1').bold).toBe(false);
    expect(book.ownCells()).toBe(0);
  });

  it('styles a whole column through the column, not through a million cells', () => {
    const book = openStyles();

    book.type('B5', '7');
    book.restyle(bold(true), 'B:B');

    expect(book.columnLook('B1').font?.bold).toBe(true);
    expect(book.ownCells()).toBe(0);
    expect(book.look('B5').bold).toBe(true);
    expect(book.look('B900000').bold).toBe(true);
    expect(book.look('C5').bold).toBe(false);
  });

  it('keeps what a styled row gave the cells where it crosses a styled column', () => {
    const book = openStyles();

    book.restyle(fill(YELLOW), '3:3');
    book.restyle(bold(true), 'B:B');

    expect(book.look('B3')).toMatchObject({ bold: true, fill: YELLOW });
    expect(book.look('A3')).toMatchObject({ bold: false, fill: YELLOW });
    expect(book.look('B4')).toMatchObject({ bold: true, fill: undefined });
  });

  it('keeps the column style on the cells of a row styled across it', () => {
    const book = openStyles();

    book.restyle(fill(YELLOW), 'B:B');
    book.restyle(italic, '3:3');

    expect(book.rowLook('A3').font?.italic).toBe(true);
    expect(book.look('B3')).toMatchObject({ italic: true, fill: YELLOW });
    expect(book.look('A3')).toMatchObject({ italic: true, fill: undefined });
  });

  it('styles the whole sheet through its columns and the rows that had a style', () => {
    const book = openStyles();

    book.restyle(fill(YELLOW), '3:3');
    book.restyle(bold(true), 'A1:XFD1048576');

    expect(book.look('A1').bold).toBe(true);
    expect(book.look('XFD1048576').bold).toBe(true);
    expect(book.look('C3')).toMatchObject({ bold: true, fill: YELLOW });
    expect(book.ownCells()).toBe(0);
  });

  it('writes a number format on a block and on a whole column', () => {
    const book = openStyles();

    book.type('A1', '0.5');
    book.restyle(format('0.00%'), 'A1:A2');
    book.restyle(format('#,##0.00'), 'C:C');

    expect(book.look('A1').format).toBe('0.00%');
    expect(book.shown('A1')).toBe('50.00%');
    expect(book.look('C10').format).toBe('#,##0.00');

    book.history.undo();
    book.history.undo();

    expect(book.look('A1').format).toBe('General');
    expect(book.look('C10').format).toBe('General');
  });

  it('writes nothing when the selection already looks that way', () => {
    const book = openStyles();

    book.restyle(bold(true), 'A1:B2');

    const again = restyleSteps(book.book, book.first, [rangeAt('A1:B2')], bold(true));

    expect(again).toEqual([]);
  });

  it('keeps bold, the fill, the font colour and a column style through XLSX', async () => {
    const book = openStyles();

    book.type('A1', 'Total');
    book.restyle(bold(true), 'A1');
    book.restyle({ kind: StyleChangeKind.Color, color: RED }, 'A1');
    book.restyle(fill(YELLOW), 'B:B');
    book.restyle({ kind: StyleChangeKind.Align, align: HorizontalAlign.Center }, 'A1');

    const read = await rewritten(book.book);
    const sheet = read.sheets[0];

    if (sheet === undefined) {
      throw new Error('the sheet was lost');
    }

    expect(cellLookAt(read, sheet, at('A1'))).toMatchObject({
      bold: true,
      color: RED,
      align: HorizontalAlign.Center,
    });

    expect(cellLookAt(read, sheet, at('B700')).fill).toEqual(YELLOW);
  });

  it('reaches a co-author as the same look', () => {
    const book = openStyles();
    const other = createWorkbook();
    const otherSheet = other.addSheet('Sheet1');
    const stepper = createStepper(other, createCalculator(other));

    const sent = [...book.restyle(bold(true), 'A1:B2'), ...book.restyle(fill(YELLOW), 'C:C')];

    for (const step of sent) {
      const wire: unknown = JSON.parse(JSON.stringify(createStepCodec(book.book).encode(step)));
      const received = createStepCodec(other).decode(wire);

      if (received === undefined) {
        throw new Error('the step did not decode');
      }

      stepper.apply(received);
    }

    expect(cellLookAt(other, otherSheet, at('B2')).bold).toBe(true);
    expect(cellLookAt(other, otherSheet, at('C40')).fill).toEqual(YELLOW);
  });
});
