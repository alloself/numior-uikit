import { describe, expect, it } from 'vite-plus/test';
import { EN_FORMULAS, createCellEditor, parseFormula, type ConditionalFormat } from '../src/core';
import { readWorkbook, writeWorkbook } from '../src/xlsx';
import type { Bytes } from '../src/xlsx/zip/zip.types';
import { readZip } from '../src/xlsx/zip/read-zip';
import { openBook } from './book-harness';
import { SALES_SHEET, xlsxPackage } from './xlsx-package';

const partOf = async (bytes: Bytes, part: string): Promise<string> => {
  const zip = readZip(bytes);

  if (!zip.ok) {
    throw new Error('not a zip');
  }
  return zip.archive.text(part);
};

const written = async ({ book, calculator }: ReturnType<typeof openBook>): Promise<Bytes> => {
  const result = await writeWorkbook(book, calculator);

  if (!result.ok) {
    throw new Error(`the book was refused: ${JSON.stringify(result.report.losses)}`);
  }
  return result.bytes;
};

const reopened = async (bytes: Bytes, name: string) => {
  const read = await readWorkbook(bytes);
  const sheet = read.kind === 'rejected' ? undefined : read.book.sheet(name);

  if (read.kind === 'rejected' || sheet === undefined) {
    throw new Error('the package was rejected');
  }

  const editor = createCellEditor(read.book, read.calculator);

  read.calculator.recalculate({ imported: true, budgetMs: Number.POSITIVE_INFINITY });

  return {
    read,
    sheet,
    cell: (row: number, col: number): readonly [string, string] => [
      editor.inputText(sheet, row, col),
      editor.shown(sheet, row, col).text,
    ],
  };
};

const ruleOver = (text: string): ConditionalFormat => {
  const parsed = parseFormula(text, EN_FORMULAS, { row: 0, col: 3 });

  if (!parsed.ok) {
    throw new Error(`${text} is not a formula`);
  }
  return {
    ranges: [{ top: 0, left: 3, bottom: 2, right: 3 }],
    rules: [
      {
        rule: { kind: 'expression', formula: parsed.ast, style: { fill: undefined } },
        priority: 1,
        stopIfTrue: false,
      },
    ],
  };
};

describe('references to a dynamic array in a file', () => {
  it('are written the way Excel names them and come back as references', async () => {
    const book = openBook();

    book.type('A1', '=SEQUENCE(3)');
    book.type('C1', '=SUM(A1#)');
    book.type('D1', '=A1#*2');
    book.name('Many', '=Sheet1!$A$1#');
    book.type('E1', '=SUM(Many)');
    book.first.conditional = [ruleOver('SUM($A$1#)>3')];
    book.shown('E1');

    const bytes = await written(book);
    const sheet = await partOf(bytes, 'xl/worksheets/sheet1.xml');
    const back = await reopened(bytes, 'Sheet1');

    expect(sheet).toContain('<f>SUM(_xlfn.ANCHORARRAY(A1))</f>');
    expect(sheet).toContain('_xlfn.ANCHORARRAY(A1)*2');
    expect(sheet).toContain('<formula>SUM(_xlfn.ANCHORARRAY($A$1))&gt;3</formula>');
    expect(sheet).not.toMatch(/A\$?1#/u);

    expect(await partOf(bytes, 'xl/workbook.xml')).toContain(
      '>_xlfn.ANCHORARRAY(Sheet1!$A$1)</definedName>',
    );

    expect([2, 3, 4].map((col) => back.cell(0, col))).toEqual([
      ['=SUM(A1#)', '6'],
      ['=A1#*2', '2'],
      ['=SUM(Many)', '6'],
    ]);

    expect(back.sheet.conditional).toEqual(book.first.conditional);
    expect(back.read.report.items).toEqual([]);
  });

  it('are read from a file of Excel and leave other uses of the function alone', async () => {
    const source = SALES_SHEET.replace(
      '<c r="H2" s="1"><v>45658</v></c>',
      '<c r="H2" cm="1"><f t="array" ref="H2:H4">_xlfn.SEQUENCE(3)</f><v>1</v></c><c r="I2"><f>SUM(_xlfn.ANCHORARRAY(H2))</f><v>6</v></c><c r="J2"><f>SUM(_xlfn.ANCHORARRAY(Rate))</f><v>4</v></c>',
    );

    const back = await reopened(await xlsxPackage({ 'xl/worksheets/sheet1.xml': source }), 'Sales');

    expect([back.cell(1, 8), back.cell(1, 9)]).toEqual([
      ['=SUM(H2#)', '6'],
      ['=SUM(ANCHORARRAY(Rate))', '4'],
    ]);
  });
});
