import { describe, expect, it } from 'vite-plus/test';
import {
  bookSteps,
  createCalculator,
  createCellEditor,
  createConditionalPainter,
  createStepCodec,
  createStepper,
  createWorkbook,
  createWorkbookDocument,
  workbookAuthority,
  type Workbook,
  type WorkbookStep,
} from '../src/core';
import { readWorkbook, readZip, writeWorkbook, type Bytes } from '../src/xlsx';
import { readPivotCache } from '../src/xlsx/read/pivot-part';
import { openBook } from './book-harness';
import { sheetWith, workbookWith, xlsxPackage } from './xlsx-package';

const FRIDAY = new Date(2024, 2, 15, 12);

const TODAY_1904 = 43_904;

const openDated = () => {
  const opened = openBook(undefined, () => FRIDAY);

  opened.commit({ kind: 'setDates', dates: '1904' });
  return opened;
};

const valueAt = (book: Workbook, row: number, col: number): number | string | undefined => {
  const value = book.sheets[0]?.cells.get(row, col);

  return value?.kind === 'number' || value?.kind === 'string' ? value.value : undefined;
};

const bookPart = async (bytes: Bytes): Promise<string> => {
  const zip = readZip(bytes);

  if (!zip.ok) {
    throw new Error('not a zip');
  }
  return zip.archive.text('xl/workbook.xml');
};

const received = (step: WorkbookStep): WorkbookStep => {
  const codec = createStepCodec(createWorkbook());
  const wire: unknown = JSON.parse(JSON.stringify(codec.encode(step)));
  const decoded = codec.decode(wire);

  if (decoded === undefined) {
    throw new Error(`the step ${step.kind} was not read back`);
  }
  return decoded;
};

describe('a book with the 1904 date system', () => {
  it('shows days from the first of January 1904 and puts a minus before earlier ones', () => {
    const sheet = openDated();

    sheet.type('A1', '=TEXT(0,"m/d/yyyy ddd")');
    sheet.type('A2', '=TEXT(1,"[$-FC19]d mmmm yyyy")');
    sheet.type('A3', '=TEXT(-1,"m/d/yyyy")');
    sheet.type('A4', '=TEXT(1.5,"[h]:mm")');
    sheet.type('A5', '=TEXT(-0.5,"h:mm;-h:mm")');
    sheet.type('A6', '=TEXT(-0.5,"h:mm;(h:mm)")');
    sheet.type('A7', '=TEXT(-0.0000001,"h:mm")');

    expect(['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7'].map((cell) => sheet.shown(cell))).toEqual([
      '1/1/1904 Fri',
      '2 января 1904',
      '-1/2/1904',
      '36:00',
      '-12:00',
      '(12:00)',
      '0:00',
    ]);
  });

  it('takes a typed date as a day of its own system and an earlier one as text', () => {
    const sheet = openDated();

    sheet.type('A1', '1/2/1904');
    sheet.type('A2', '12/31/1903');

    expect([valueAt(sheet.book, 0, 0), valueAt(sheet.book, 1, 0)]).toEqual([1, '12/31/1903']);
    expect([sheet.shown('A1'), sheet.input('A1')]).toEqual(['1/2/1904', '1/2/1904']);
  });

  it.each([
    ['=DATE(1904,1,1)', '0'],
    ['=DATE(1903,12,31)', '#NUM!'],
    ['=DATEVALUE("3/15/2024")', String(TODAY_1904)],
    ['=TODAY()', String(TODAY_1904)],
    ['=NOW()-TODAY()', '0.5'],
    ['=YEAR(0)', '1904'],
    ['=YEAR(-1)', '#NUM!'],
    ['=MONTH("3/15/2024")', '3'],
    ['=WEEKDAY(0)', '6'],
    ['=ISOWEEKNUM(TODAY())', '11'],
    ['=EDATE(0,1)', '31'],
    ['=EOMONTH(0,0)', '30'],
    ['=EDATE(0,-1)', '#NUM!'],
    ['=WORKDAY(0,1)', '3'],
    ['=WORKDAY(0,1,3)', '4'],
    ['=WORKDAY.INTL(0,1,11)', '1'],
    ['=NETWORKDAYS(0,6)', '5'],
    ['=DAYS("3/15/2024",0)', String(TODAY_1904)],
    ['=DATEDIF(0,TODAY(),"y")', '120'],
    ['=VALUE("1/2/1904")', '1'],
    ['=NUMBERVALUE("1/2/1904")', '1'],
    ['=NETWORKDAYS(0,6,"1/4/1904")', '4'],
    ['=COUNTIF(B1:B2,">=1/1/1904")', '2'],
  ])('computes %s as %s', (formula, shown) => {
    const sheet = openDated();

    sheet.type('B1', '0');
    sheet.type('B2', '1');
    sheet.type('A1', `=TEXT(${formula.slice(1)},"General")`);

    expect(sheet.shown('A1')).toBe(shown);
  });

  it('paints the days of this month', () => {
    const sheet = openDated();
    const style = { font: { bold: true } };

    sheet.type('A1', '3/1/2024');
    sheet.type('A2', '2/29/2024');

    sheet.first.conditional = [
      {
        ranges: [{ top: 0, left: 0, bottom: 1, right: 0 }],
        rules: [
          {
            rule: { kind: 'timePeriod', period: 'thisMonth', style },
            priority: 1,
            stopIfTrue: false,
          },
        ],
      },
    ];

    const looks = createConditionalPainter(sheet.calculator).looks(sheet.first, {
      top: 0,
      left: 0,
      bottom: 1,
      right: 0,
    });

    expect([...looks.keys()]).toEqual([0]);
  });

  it('counts again when the system changes and when the change is undone', () => {
    const sheet = openBook();

    sheet.type('A1', '=YEAR(366)');

    expect(sheet.shown('A1')).toBe('1900');

    sheet.commit({ kind: 'setDates', dates: '1904' });

    expect(sheet.shown('A1')).toBe('1905');

    sheet.history.undo();

    expect(sheet.shown('A1')).toBe('1900');
  });

  it('counts in the system the book already has when the calculator hears of it later', () => {
    const sheet = openBook();

    sheet.type('A1', '=YEAR(366)');
    sheet.book.setDates('1904');
    sheet.commit({ kind: 'setDates', dates: '1904' });

    expect(sheet.shown('A1')).toBe('1905');
  });

  it('gives way to the usual system when a book without it is loaded in its place', () => {
    const sheet = openDated();
    const document = createWorkbookDocument({ book: sheet.book, calculator: sheet.calculator });
    const usual = workbookAuthority([{ kind: 'addSheet', name: 'Sheet1', index: 0 }]);

    const loaded = document.load(usual.snapshot(), 1);

    expect([loaded, sheet.book.dates]).toEqual([true, '1900']);

    sheet.type('A1', '=YEAR(366)');

    expect(sheet.shown('A1')).toBe('1900');
  });

  it('reads a day of a pivot cache in the system of the book', async () => {
    const part = 'xl/pivotCache/pivotCacheDefinition1.xml';

    const zip = readZip(
      await xlsxPackage({
        [part]:
          '<pivotCacheDefinition xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cacheFields count="1"><cacheField name="Day"><sharedItems containsDate="1" count="1"><d v="1904-01-02T00:00:00"/></sharedItems></cacheField></cacheFields></pivotCacheDefinition>',
      }),
    );

    if (!zip.ok) {
      throw new Error('not a zip');
    }

    const cache = await readPivotCache(zip.archive, part, '1904', {});

    expect(cache.items).toEqual([[{ kind: 'number', value: 1 }]]);
  });

  it('is read from a file, edited and written back with the same system', async () => {
    const read = await readWorkbook(
      await xlsxPackage({
        'xl/workbook.xml': workbookWith(' date1904="1"'),
        'xl/worksheets/sheet1.xml': sheetWith(
          '<row r="1"><c r="A1" t="d"><v>1904-01-02</v></c><c r="B1"><f>YEAR(A1)</f><v>1904</v></c></row>',
        ),
        'xl/worksheets/_rels/sheet1.xml.rels': undefined,
        'xl/tables/table1.xml': undefined,
      }),
    );

    if (read.kind === 'rejected') {
      throw new Error(`the package was rejected: ${read.reason}`);
    }

    read.calculator.recalculate({ imported: true, budgetMs: Number.POSITIVE_INFINITY });

    expect(read.kind).toBe('editable');
    expect(read.report.readOnly).toBe(false);
    expect([valueAt(read.book, 0, 0), valueAt(read.book, 0, 1)]).toEqual([1, 1904]);

    const saved = await writeWorkbook(read.book, read.calculator, { source: read.source });

    expect(saved.ok && (await bookPart(saved.bytes))).toContain(
      '<workbookPr date1904="1" defaultThemeVersion="164011"/>',
    );
  });

  it('writes the system once, however the file spelled it', async () => {
    const read = await readWorkbook(
      await xlsxPackage({ 'xl/workbook.xml': workbookWith(" date1904 = 'true'") }),
    );

    if (read.kind === 'rejected') {
      throw new Error(`the package was rejected: ${read.reason}`);
    }

    const same = await writeWorkbook(read.book, read.calculator, { source: read.source });

    expect(same.ok && (await bookPart(same.bytes)).match(/date1904/gu)).toHaveLength(1);

    createStepper(read.book, read.calculator).apply({ kind: 'setDates', dates: '1900' });

    const changed = await writeWorkbook(read.book, read.calculator, { source: read.source });

    expect(changed.ok && (await bookPart(changed.bytes))).not.toContain('date1904');
  });

  it('is shown and edited through a locale that does not know the system', () => {
    const sheet = openDated();
    const editor = createCellEditor(sheet.book, sheet.calculator);
    const typed = editor.input(sheet.first, 0, 0, '3/15/2024');

    if (!typed.ok) {
      throw new Error('the date was not read');
    }

    sheet.commit(typed.step);

    expect(valueAt(sheet.book, 0, 0)).toBe(TODAY_1904);
    expect(editor.inputText(sheet.first, 0, 0)).toBe('3/15/2024');
  });

  it('reaches a collaborator, who saves the book in the same system', async () => {
    const own = openDated();

    own.type('A1', '1/2/1904');
    own.type('B1', '=YEAR(A1)');

    const book = createWorkbook();
    const calculator = createCalculator(book);
    const stepper = createStepper(book, calculator);

    bookSteps(own.book, own.calculator).forEach((step) => {
      stepper.apply(received(step));
    });

    calculator.recalculate({ budgetMs: Number.POSITIVE_INFINITY });

    expect([valueAt(book, 0, 0), valueAt(book, 0, 1)]).toEqual([1, 1904]);

    const saved = await writeWorkbook(book, calculator);

    expect(saved.ok && (await bookPart(saved.bytes))).toContain('<workbookPr date1904="1"/>');
  });
});
