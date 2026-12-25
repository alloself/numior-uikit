import { describe, expect, it } from 'vite-plus/test';
import {
  RU_FORMULAS,
  createCellClips,
  createCellEditor,
  createStepCodec,
  followLines,
  keyedStep,
  localStep,
  parseFormula,
  parseRange,
  printFormula,
  referenceSpans,
  retarget,
  sheetKeys,
  toggleAnchors,
  type CellRange,
  type WorkbookStep,
} from '../src/core';
import { SHEETS_READERS, SHEETS_REFUSED } from '../src/core/calc/areas';
import { bookNames } from '../src/core/workbook';
import { readWorkbook, writeWorkbook } from '../src/xlsx';
import { openBook } from './book-harness';
import { SALES_SHEET, xlsxPackage } from './xlsx-package';

type Quarter = ReturnType<typeof openQuarter>;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr'];

const rangeAt = (address: string): CellRange => {
  const range = parseRange(address);

  if (range === undefined) {
    throw new Error(`${address} is not a range`);
  }
  return range;
};

const openQuarter = () => {
  const book = openBook();

  const commit = (step: WorkbookStep): void => {
    const outcome = book.commit(step);

    if (!outcome.ok) {
      throw new Error(`The step was refused: ${outcome.reason}`);
    }
  };

  const addSheet = (name: string, before?: string): void => {
    const next = book.book.sheets.findIndex((sheet) => sheet.name === before);

    commit({ kind: 'addSheet', name, index: next < 0 ? book.book.sheets.length : next });
  };

  for (const [index, month] of MONTHS.entries()) {
    const weight = 2 ** index;

    addSheet(month);
    book.type('B2', String(weight), month);
    book.type('B3', String(weight * 10), month);
    book.type('C2', String(weight * 100), month);
    book.type('C3', String(weight * 1000), month);
  }

  return {
    ...book,
    commit,
    addSheet,
    dropSheet: (name: string): void => {
      commit({ kind: 'removeSheet', name });
    },
    rename: (from: string, to: string): void => {
      commit({ kind: 'renameSheet', from, to });
    },
    result: (text: string): string => {
      book.type('A1', text);
      return book.shown('A1');
    },
    undo: (): void => {
      book.history.undo();
    },
  };
};

const failureOf = (text: string): string | undefined => {
  const parsed = parseFormula(text);

  return parsed.ok ? undefined : parsed.error.reason;
};

const stepOf = (book: Quarter, address: string): WorkbookStep => {
  const { top, left } = rangeAt(address);

  return {
    kind: 'setCells',
    sheet: 'Sheet1',
    cells: [{ row: top, col: left, content: book.calculator.contentAt(book.first, top, left) }],
  };
};

describe('references across sheets measured in Excel 16', () => {
  it.each([
    ['a span', '=SUM(Jan:Mar!B2)', '=SUM(Jan:Mar!B2)'],
    ['a span typed backwards', '=SUM(Mar:Jan!B2)', '=SUM(Jan:Mar!B2)'],
    ['a quoted span', "=SUM('Jan:Mar'!B2)", '=SUM(Jan:Mar!B2)'],
    ['a span of one sheet', '=SUM(Jan:Jan!B2)', '=SUM(Jan!B2)'],
    ['anchored corners', '=SUM(Jan:Mar!$B$2:C$3)', '=SUM(Jan:Mar!$B$2:C$3)'],
    ['whole columns', '=SUM(Jan:Mar!B:B)', '=SUM(Jan:Mar!B:B)'],
    ['whole rows', '=SUM(Jan:Mar!2:3)', '=SUM(Jan:Mar!2:3)'],
    ['a sheet the book lacks', '=SUM(Jan:Nope!B2)', '=SUM(Jan:Nope!B2)'],
  ])('writes %s the way Excel does', (_name, typed, shown) => {
    const book = openQuarter();

    book.type('A1', typed);

    expect(book.input('A1')).toBe(shown);
  });

  it('puts the quotes around the whole span and reads the Russian spelling', () => {
    const parsed = parseFormula("=СУММ('Мой лист:Март'!B2:B3;Янв:Март!B2)", RU_FORMULAS);

    expect(parsed.ok ? printFormula(parsed.ast, RU_FORMULAS) : undefined).toBe(
      "СУММ('Мой лист:Март'!B2:B3;Янв:Март!B2)",
    );
  });

  it.each([
    ['a cell on the left', '=SUM(S1:Jan!B2)'],
    ['a number of a row on the left', '=SUM(R2C2:Jan!B2)'],
    ['spaces inside the span', '=SUM(Jan : Mar!B2)'],
    ['a name', '=SUM(Jan:Mar!Rate)'],
    ['a spilled range', '=SUM(Jan:Mar!B2#)'],
    ['three sheets', "=SUM('Jan:Feb:Mar'!B2)"],
    ['an empty end', "=SUM('Jan:'!B2)"],
    ['another book', "=SUM('[1]Jan:Mar'!B2)"],
    ['a second span after the colon', "=SUM('Jan:Mar'!B2:'Jan:Mar'!B3)"],
  ])('refuses %s', (_name, text) => {
    expect(failureOf(text)).toBe('reference');
  });

  it.each([
    ['=SUM(Jan:Mar!B2)', '7'],
    ['=SUM(Jan:Mar!B2:B3)', '77'],
    ['=SUM(Jan:Mar!B:B)', '77'],
    ['=SUM(Jan:Mar!2:3)', '7777'],
    ['=SUM(Jan:Mar!B2,Apr!B2,5)', '20'],
    ['=COUNT(Jan:Mar!A1:Z99)', '12'],
    ['=COUNTA(Jan:Mar!B2:B3)', '6'],
    ['=ROUND(AVERAGE(Jan:Mar!B2:B3),4)', '12.8333'],
    ['=ROUND(AVERAGEA(Jan:Mar!B2:B3),4)', '12.8333'],
    ['=MAX(Jan:Mar!B2)-MIN(Jan:Mar!B2)', '3'],
    ['=MAXA(Jan:Mar!B2:B3)', '40'],
    ['=MINA(Jan:Mar!B2:B3)', '1'],
    ['=PRODUCT(Jan:Mar!B2:B3)', '64000'],
    ['=SUMSQ(Jan:Mar!B2:B3)', '2121'],
    ['=ROUND(STDEV(Jan:Mar!B2:B3),4)', '15.0521'],
    ['=ROUND(STDEV.P(Jan:Mar!B2:B3),4)', '13.7407'],
    ['=ROUND(VAR.S(Jan:Mar!B2:B3),4)', '226.5667'],
    ['=ROUND(VARP(Jan:Mar!B2:B3),4)', '188.8056'],
    ['=MEDIAN(Jan:Mar!B2:B3)', '7'],
    ['=ROUND(GEOMEAN(Jan:Mar!B2:B3),4)', '6.3246'],
    ['=ROUND(HARMEAN(Jan:Mar!B2:B3),4)', '3.1169'],
    ['=ROUND(AVEDEV(Jan:Mar!B2:B3),4)', '11.4444'],
    ['=ROUND(DEVSQ(Jan:Mar!B2:B3),3)', '1132.833'],
    ['=LARGE(Jan:Mar!B2:B3,2)', '20'],
    ['=SMALL(Jan:Mar!B2:B3,2)', '2'],
    ['=RANK(1,Jan:Mar!B2:B3)', '6'],
    ['=PERCENTILE(Jan:Mar!B2:B3,0.5)', '7'],
    ['=QUARTILE.INC(Jan:Mar!B2:B3,1)', '2.5'],
    ['=QUARTILE.EXC(Jan:Mar!B2:B3,1)', '1.75'],
    ['=ROUND(NPV(0.1,Jan:Mar!B2:B3),2)', '49.4'],
    ['=MIRR(Jan:Mar!B2:B3,0.1,0.1)', '#DIV/0!'],
    ['=AND(Jan:Mar!B2:B3)', 'TRUE'],
    ['=OR(Jan:Mar!B2:B3)', 'TRUE'],
    ['=XOR(Jan:Mar!B2:B3)', 'FALSE'],
    ['=CONCAT(Jan:Mar!B2:B4)', '110220440'],
    ['=TEXTJOIN(",",TRUE,Jan:Mar!B2:B4)', '1,10,2,20,4,40'],
    ['=TEXTJOIN(",",FALSE,Jan:Mar!B2:B4)', '1,10,,2,20,,4,40,'],
    ['=SUM(IF(TRUE,Jan:Mar!B2:B3))', '77'],
    ['=SUM(CHOOSE(1,Jan:Mar!B2:B3))', '77'],
    ['=IFERROR(SUM(Jan:Mar!B2:B3),0)', '77'],
  ])('computes %s', (text, value) => {
    expect(openQuarter().result(text)).toBe(value);
  });

  it.each([
    ['=Jan:Mar!B2', '#REF!'],
    ['=Jan:Mar!B2:B3', '#REF!'],
    ['=SUM(Jan:Mar!B2+1)', '#REF!'],
    ['=-Jan:Mar!B2', '#REF!'],
    ['=SUM(@Jan:Mar!B2)', '#REF!'],
    ['=Jan:Mar!B2&"x"', '#REF!'],
    ['=ABS(Jan:Mar!B2)', '#REF!'],
    ['=ROUND(Jan:Mar!B2,1)', '#REF!'],
    ['=NPV(Jan:Mar!B2,1)', '#REF!'],
    ['=LARGE(Apr!B2:B3,Jan:Mar!B2)', '#REF!'],
    ['=IF(Jan:Mar!B2>0,1,2)', '#REF!'],
    ['=IF(Jan:Mar!B2,1,2)', '#REF!'],
    ['=SUMPRODUCT(Jan:Mar!B2:B3)', '#REF!'],
    ['=TRANSPOSE(Jan:Mar!B2:B3)', '#REF!'],
    ['=MODE(Jan:Mar!B2:B3)', '#REF!'],
    ['=SUM(INDIRECT("Jan:Mar!B2"))', '#REF!'],
    ['=SUM(Jan:Nope!B2)', '#REF!'],
    ['=IF(TRUE,Jan:Mar!B2)', '#VALUE!'],
    ['=IF(TRUE,Jan:Mar!B2)+1', '#VALUE!'],
    ['=CHOOSE(1,Jan:Mar!B2)', '#VALUE!'],
    ['=SUM(IFS(TRUE,Jan:Mar!B2:B3))', '#VALUE!'],
    ['=SUM(SWITCH(1,1,Jan:Mar!B2:B3))', '#VALUE!'],
    ['=COUNTBLANK(Jan:Mar!B2:B3)', '#VALUE!'],
    ['=ROWS(Jan:Mar!B2:B3)', '#VALUE!'],
    ['=COLUMN(Jan:Mar!B2)', '#VALUE!'],
    ['=AREAS(Jan:Mar!B2)', '#VALUE!'],
    ['=N(Jan:Mar!B2)', '#VALUE!'],
    ['=SUBTOTAL(9,Jan:Mar!B2:B3)', '#VALUE!'],
    ['=SUMIF(Jan:Mar!B2:B3,">1")', '#VALUE!'],
    ['=COUNTIFS(Jan:Mar!B2:B3,">1")', '#VALUE!'],
    ['=INDEX(Jan:Mar!B2:B3,1)', '#VALUE!'],
    ['=MATCH(1,Jan:Mar!B2:B3,0)', '#VALUE!'],
    ['=VLOOKUP(1,Jan:Mar!B2:C3,2,FALSE)', '#VALUE!'],
    ['=IRR(Jan:Mar!B2:B3)', '#VALUE!'],
    ['=SUM(Jan:Mar!B2:B3 Jan:Mar!B2)', '#VALUE!'],
    ['=SUM((Jan:Mar!B2,Jan!B3))', '#NAME?'],
    ['=ISREF(Jan:Mar!B2)', 'FALSE'],
    ['=ISERROR(Jan:Mar!B2)', 'TRUE'],
    ['=TYPE(Jan:Mar!B2)', '16'],
    ['=ERROR.TYPE(Jan:Mar!B2)', '4'],
    ['=IFERROR(Jan:Mar!B2,0)', '0'],
  ])('answers %s with %s', (text, value) => {
    expect(openQuarter().result(text)).toBe(value);
  });

  it('names only functions the sheet knows among those that read or refuse spans', () => {
    const { calculator } = openQuarter();
    const named = [...SHEETS_READERS, ...SHEETS_REFUSED];

    expect(named.filter((name) => calculator.functions.get(name) === undefined)).toEqual([]);
  });

  it('computes a name that holds a span and answers with an error where the name stands alone', () => {
    const book = openQuarter();

    book.name('Span', '=Jan:Mar!$B$2');

    expect(book.result('=SUM(Span)')).toBe('7');
    expect(book.result('=Span')).toBe('#VALUE!');

    book.type('B2', '100', 'Feb');

    expect(book.result('=SUM(Span)')).toBe('105');
  });

  it('takes no number format from the cells of a span', () => {
    const book = openQuarter();

    book.type('D2', '50%', 'Jan');

    expect(book.result('=SUM(Jan!D2)')).toBe('50%');

    book.type('A2', '=SUM(Jan:Mar!D2)');

    expect(book.shown('A2')).toBe('0.5');
  });
});

describe('sheets of a span', () => {
  it.each([
    ['a cell of the first sheet', 'Jan', '106'],
    ['a cell of a sheet inside', 'Feb', '105'],
    ['a cell of the last sheet', 'Mar', '103'],
    ['a cell outside', 'Apr', '7'],
  ])('recalculates after a change in %s', (_name, sheet, total) => {
    const book = openQuarter();

    book.type('A1', '=SUM(Jan:Mar!B2)');
    book.shown('A1');
    book.type('B2', '100', sheet);

    expect(book.shown('A1')).toBe(total);
  });

  it.each([
    ['the first sheet', ['Jan'], '=SUM(Feb:Mar!B2)', '6'],
    ['a sheet inside', ['Feb'], '=SUM(Jan:Mar!B2)', '5'],
    ['the last sheet', ['Mar'], '=SUM(Jan:Feb!B2)', '3'],
    ['two sheets', ['Jan', 'Feb'], '=SUM(Mar!B2)', '4'],
    ['every sheet', ['Jan', 'Feb', 'Mar'], '=SUM(#REF!)', '#REF!'],
    ['a sheet outside', ['Apr'], '=SUM(Jan:Mar!B2)', '7'],
  ])('follows the deletion of %s and comes back on undo', (_name, sheets, text, total) => {
    const book = openQuarter();

    book.type('A1', '=SUM(Jan:Mar!B2)');
    book.shown('A1');

    sheets.forEach(book.dropSheet);

    expect([book.input('A1'), book.shown('A1')]).toEqual([text, total]);

    sheets.forEach(book.undo);

    expect([book.input('A1'), book.shown('A1')]).toEqual(['=SUM(Jan:Mar!B2)', '7']);
  });

  it('counts a sheet put inside the span and leaves out one put beside it', () => {
    const book = openQuarter();

    book.type('A1', '=SUM(Jan:Mar!B2)');
    book.name('Span', '=Jan:Mar!$B$2');
    book.type('A2', '=SUM(Span)');
    book.shown('A1');
    book.addSheet('Extra', 'Feb');
    book.type('B2', '1000', 'Extra');
    book.addSheet('Beside', 'Apr');
    book.type('B2', '5000', 'Beside');

    expect([book.shown('A1'), book.shown('A2')]).toEqual(['1007', '1007']);

    book.undo();
    book.undo();
    book.undo();
    book.undo();

    expect([book.shown('A1'), book.shown('A2')]).toEqual(['7', '7']);
  });

  it('starts to compute once the sheet it lacked appears', () => {
    const book = openQuarter();

    book.type('A1', '=SUM(Jan:May!B2)');

    expect(book.shown('A1')).toBe('#REF!');

    book.addSheet('May');
    book.type('B2', '16', 'May');

    expect(book.shown('A1')).toBe('31');
  });

  it('starts to compute once another sheet takes the name it lacked', () => {
    const book = openQuarter();

    book.type('A1', '=SUM(Jan:May!B2)');
    book.type('A2', '=May!B2');
    book.name('Span', '=Jan:May!$B$2');
    book.type('A3', '=SUM(Span)');

    expect(['A1', 'A2', 'A3'].map((cell) => book.shown(cell))).toEqual(['#REF!', '#REF!', '#REF!']);

    book.rename('Apr', 'May');

    expect(['A1', 'A2', 'A3'].map((cell) => book.shown(cell))).toEqual(['15', '8', '15']);
  });

  it('leaves a removed sheet out of functions that count empty cells too', () => {
    const book = openQuarter();

    book.type('A1', '=TEXTJOIN(",",FALSE,Jan:Mar!B2)');
    book.name('Span', '=Jan:Mar!$B$2');
    book.type('A2', '=TEXTJOIN(",",FALSE,Span)');
    book.type('B2', '', 'Feb');

    expect([book.shown('A1'), book.shown('A2')]).toEqual(['1,,4', '1,,4']);

    book.dropSheet('Feb');

    expect([book.shown('A1'), book.shown('A2')]).toEqual(['1,4', '1,4']);

    book.undo();

    expect([book.shown('A1'), book.shown('A2')]).toEqual(['1,,4', '1,,4']);
  });

  it('follows a new name of its ends and ignores the names inside', () => {
    const book = openQuarter();

    book.type('A1', '=SUM(Jan:Mar!B2)');
    book.rename('Jan', 'New name');
    book.rename('Feb', 'Inner');

    expect([book.input('A1'), book.shown('A1')]).toEqual(["=SUM('New name:Mar'!B2)", '7']);
  });

  it('is a circular reference when its own cell stands inside', () => {
    const book = openQuarter();

    book.type('B2', '=SUM(Jan:Mar!B2:B3)', 'Feb');
    book.shown('B2', 'Feb');

    expect(book.calculator.formulaAt(book.book.sheets[3] ?? book.first, 1, 1)?.state).toBe('cycle');
  });
});

describe('lines and cells of the sheets in a span', () => {
  it.each([
    ['a row above in the first sheet', 'insert', '1', 'Jan', '=SUM(Jan:Mar!B2)', '6'],
    ['a row above in a sheet inside', 'insert', '2', 'Feb', '=SUM(Jan:Mar!B2)', '5'],
    ['a column before', 'insert', 'A', 'Mar', '=SUM(Jan:Mar!B2)', '3'],
    ['a row inside the range', 'insert', '3', 'Feb', '=SUM(Jan:Mar!B2:B3)', '57'],
    ['a row of a sheet outside', 'insert', '1', 'Apr', '=SUM(Jan:Mar!B2)', '7'],
    ['the row itself', 'remove', '2', 'Jan', '=SUM(Jan:Mar!B2)', '16'],
    ['a row above', 'remove', '1', 'Mar', '=SUM(Jan:Mar!B2)', '43'],
  ] as const)(
    'keeps the address after %s changes and reads what stands there now',
    (_name, action, line, sheet, text, total) => {
      const book = openQuarter();

      book.type('A1', text);
      book.shown('A1');
      book[action](line, 1, sheet);

      expect([book.input('A1'), book.shown('A1')]).toEqual([text, total]);

      book.type('B2', '100', 'Feb');
      book.type('B3', '0', 'Feb');

      const changed = book.shown('A1');

      book.undo();
      book.undo();
      book.undo();

      expect(changed).not.toBe(total);
      expect(book.shown('A1')).toBe(text.includes('B3') ? '77' : '7');
    },
  );

  it('keeps the address when lines move the formula itself', () => {
    const book = openQuarter();

    book.type('E5', '=SUM(Jan:Mar!B2)', 'Feb');
    book.insert('1', 2, 'Feb');

    expect([book.input('E7', 'Feb'), book.shown('E7', 'Feb')]).toEqual(['=SUM(Jan:Mar!B2)', '5']);
  });

  it('follows a cell changed after two shifts in a row', () => {
    const book = openQuarter();

    book.type('A1', '=SUM(Jan:Mar!B2)');
    book.shown('A1');
    book.insert('1', 1, 'Feb');
    book.insert('1', 1, 'Feb');
    book.type('B2', '50', 'Feb');

    expect(book.shown('A1')).toBe('55');

    book.type('B2', '60', 'Feb');

    expect(book.shown('A1')).toBe('65');
  });

  it('keeps the address of cells cut away and moves the address of a copied formula', () => {
    const book = openQuarter();
    const clips = createCellClips(book.book, book.calculator);

    book.type('A1', '=SUM(Jan:Mar!B2)');

    const cells = clips.copy('Feb', rangeAt('B2'));
    const formula = clips.copy('Sheet1', rangeAt('A1'));
    const moved = cells && clips.move('Feb', cells, { row: 5, col: 5 })?.step;

    expect(moved).toBeDefined();

    if (moved !== undefined) {
      book.commit(moved);
    }

    expect([book.input('A1'), book.shown('A1')]).toEqual(['=SUM(Jan:Mar!B2)', '5']);

    const copied = formula && clips.paste('Sheet1', formula, rangeAt('B2'))?.step;

    expect(copied).toBeDefined();

    if (copied !== undefined) {
      book.commit(copied);
    }

    expect(book.input('B2')).toBe('=SUM(Jan:Mar!C3)');
  });
});

describe('a span outside the sheet', () => {
  it('cycles its anchors, takes another range and names no sheet of another book', () => {
    const text = '=SUM(Jan:Mar!B2:C3)';
    const [span] = referenceSpans(text);

    if (span === undefined) {
      throw new Error('The span is not read');
    }

    expect(toggleAnchors(text, span).text).toBe('=SUM(Jan:Mar!$B$2:$C$3)');
    expect(retarget(text, span, rangeAt('D4:E5')).text).toBe('=SUM(Jan:Mar!D4:E5)');
    expect(referenceSpans("='[1]Jan:Mar'!B2").map((found) => found.external)).toEqual([true]);
  });

  it('travels to other participants by the keys of its sheets', () => {
    const book = openQuarter();

    book.type('A1', '=SUM(Jan:Mar!B2)');

    const names = sheetKeys(book.book);
    const keyed = keyedStep(stepOf(book, 'A1'), names);

    book.rename('Jan', 'January');

    const local = keyed && localStep(keyed, sheetKeys(book.book));

    expect(local).toMatchObject({
      cells: [{ content: { ast: { args: [{ sheet: { first: 'January', last: 'Mar' } }] } } }],
    });

    book.dropSheet('Mar');

    expect(keyed && localStep(keyed, sheetKeys(book.book))).toMatchObject({
      cells: [{ content: { ast: { args: [{ kind: 'error', code: '#REF!' }] } } }],
    });
  });

  it('passes the step codec and is refused with half a span', () => {
    const book = openQuarter();
    const codec = createStepCodec(book.book);

    book.type('A1', '=SUM(Jan:Mar!B2,Jan:Mar!B2:C3,Jan:Mar!B:B,Jan:Mar!2:3)');

    const text = JSON.stringify(codec.encode(stepOf(book, 'A1')));

    expect(codec.decode(JSON.parse(text))).toEqual(stepOf(book, 'A1'));
    expect(codec.decode(JSON.parse(text.replace(',"last":"Mar"', '')))).toBeUndefined();
  });

  it('is read from a file, computed and written with the same text', async () => {
    const book = openQuarter();

    book.rename('Jan', 'Jan 1');
    book.type('A1', "=SUM('Jan 1:Mar'!B2)");
    book.name('Span', "='Jan 1:Mar'!$B$2");
    book.type('A2', '=SUM(Span)');
    book.shown('A1');

    const written = await writeWorkbook(book.book, book.calculator);

    if (!written.ok) {
      throw new Error('The book was refused');
    }

    const read = await readWorkbook(written.bytes);

    if (read.kind === 'rejected') {
      throw new Error(read.reason);
    }

    const editor = createCellEditor(read.book, read.calculator);
    const sheet = read.book.sheets[0];

    if (sheet === undefined) {
      throw new Error('The sheet is missing');
    }

    read.calculator.recalculate({ imported: true, budgetMs: Number.POSITIVE_INFINITY });

    expect(read.report.items).toEqual([]);
    expect(editor.inputText(sheet, 0, 0)).toBe("=SUM('Jan 1:Mar'!B2)");
    expect([0, 1].map((row) => editor.shown(sheet, row, 0).text)).toEqual(['7', '7']);
  });

  it('takes a word before the colon for a sheet only when the book has such a sheet', async () => {
    const book = openQuarter();
    const { sheets } = bookNames(book.book);

    book.name('Start', '=Jan!$B$2');

    expect(parseFormula('SUM(Start:Jan!B3)', undefined, undefined, { sheets }).ok).toBe(false);
    expect(parseFormula('SUM(Feb:Jan!B3)', undefined, undefined, { sheets }).ok).toBe(true);
    expect(parseFormula("SUM('Start:Jan'!B3)", undefined, undefined, { sheets }).ok).toBe(true);

    const read = await readWorkbook(
      await xlsxPackage({
        'xl/worksheets/sheet1.xml': SALES_SHEET.replace('B2*Rate', 'SUM(Rate:Sales!B2)'),
      }),
    );

    if (read.kind === 'rejected') {
      throw new Error(read.reason);
    }

    read.calculator.recalculate({ imported: true, budgetMs: Number.POSITIVE_INFINITY });

    expect(read.book.sheet('Sales')?.cells.get(1, 2)).toEqual({ kind: 'number', value: 0.75 });
    expect(read.report.items.map(({ code }) => code)).toContain('formula-kept');
  });

  it('is one coloured reference in the formula bar that line changes leave alone', () => {
    const text = "=SUM(Jan:Mar!B2:C3)+SUM('Jan 1:Mar'!B2)+Jan!B2";
    const spans = referenceSpans(text);

    expect(spans.map((span) => text.slice(span.start, span.end))).toEqual([
      'Jan:Mar!B2:C3',
      "'Jan 1:Mar'!B2",
      'Jan!B2',
    ]);

    expect(spans.map((span) => span.sheet)).toEqual([
      { first: 'Jan', last: 'Mar' },
      { first: 'Jan 1', last: 'Mar' },
      'Jan',
    ]);

    expect(followLines(text, [{ sheet: 'Jan', axis: 'rows', at: 0, count: 1 }], 'Jan')?.text).toBe(
      "=SUM(Jan:Mar!B2:C3)+SUM('Jan 1:Mar'!B2)+Jan!B3",
    );
  });
});
