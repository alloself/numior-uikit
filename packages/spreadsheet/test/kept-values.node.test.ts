import { describe, expect, it } from 'vite-plus/test';
import {
  RU_LOCALE,
  bookSteps,
  createCalculator,
  createCellClips,
  createCellEditor,
  createStepCodec,
  createStepper,
  createWorkbook,
  numberValue,
  parseCell,
  parseRange,
  type CellValue,
  type Workbook,
  type WorkbookStep,
} from '../src/core';
import { readWorkbook, readZip, writeWorkbook } from '../src/xlsx';
import { SALES_SHEET, workbookWith, xlsxPackage } from './xlsx-package';

const FORECAST = '_xlfn.FORECAST.ETS(B2,B2:B4,A2:A4)';

const ARRAY_CELLS =
  '<row r="7"><c r="A7"><f t="array" ref="A7:B8">_xlfn.FORECAST.ETS(B2:B3,B2:B4,A2:A4)</f><v>1</v></c><c r="B7"><v>2</v></c><c r="D7"><f>A7*10</f><v>10</v></c></row><row r="8"><c r="A8"><v>3</v></c><c r="B8"><v>4</v></c></row></sheetData>';

const at = (address: string): { readonly row: number; readonly col: number } => {
  const cell = parseCell(address);

  if (cell === undefined) {
    throw new Error(`${address} is not a cell`);
  }
  return cell;
};

const rangeAt = (address: string) => {
  const range = parseRange(address);

  if (range === undefined) {
    throw new Error(`${address} is not a range`);
  }
  return range;
};

const sheetIn = (book: Workbook, name: string) => {
  const sheet = book.sheet(name);

  if (sheet === undefined) {
    throw new Error(`${name} is missing`);
  }
  return sheet;
};

const typed = (address: string, value: number): WorkbookStep => ({
  kind: 'setCells',
  sheet: 'Sales',
  cells: [{ ...at(address), content: { kind: 'value', value: numberValue(value) } }],
});

const cleared = (address: string): WorkbookStep => ({
  kind: 'setCells',
  sheet: 'Sales',
  cells: [{ ...at(address), content: { kind: 'empty' } }],
});

const rowsStep = (kind: 'insertLines' | 'deleteLines', row: number): WorkbookStep => ({
  kind,
  sheet: 'Sales',
  axis: 'rows',
  at: row - 1,
  count: 1,
});

const openSales = async (
  change: (sheet: string) => string = (sheet) => sheet,
  workbook = workbookWith(''),
) => {
  const read = await readWorkbook(
    await xlsxPackage({
      'xl/worksheets/sheet1.xml': change(SALES_SHEET),
      'xl/workbook.xml': workbook,
    }),
  );

  if (read.kind === 'rejected') {
    throw new Error(`the package was rejected: ${read.reason}`);
  }

  const { book, calculator, source } = read;
  const stepper = createStepper(book, calculator);
  const editor = createCellEditor(book, calculator);
  const clips = createCellClips(book, calculator);

  const changed = (step: WorkbookStep): WorkbookStep => {
    const result = stepper.apply(step);

    if (!result.ok) {
      throw new Error(`The step was refused: ${result.reason}`);
    }

    return result.inverse;
  };

  const apply = (step: WorkbookStep): WorkbookStep => {
    const inverse = changed(step);

    calculator.recalculate({ budgetMs: Number.POSITIVE_INFINITY });
    return inverse;
  };

  return {
    book,
    calculator,
    changed,
    apply,
    recalculate: (): void => {
      calculator.recalculate({ imported: true, budgetMs: Number.POSITIVE_INFINITY });
    },
    shown: (address: string, sheet = 'Sales'): string =>
      editor.shown(sheetIn(book, sheet), at(address).row, at(address).col).text,
    copied: (from: string, to: string): void => {
      const clip = clips.copy('Sales', rangeAt(from));
      const pasted = clip === undefined ? undefined : clips.paste('Sales', clip, rangeAt(to));

      if (pasted === undefined) {
        throw new Error('nothing to paste');
      }

      apply(pasted.step);
    },
    moved: (from: string, to: string): void => {
      const clip = clips.copy('Sales', rangeAt(from));
      const placed = clip === undefined ? undefined : clips.move('Sales', clip, at(to));

      if (placed === undefined) {
        throw new Error('nothing to move');
      }

      apply(placed.step);
    },
    saved: async (address: string) => {
      const result = await writeWorkbook(book, calculator, { source });
      const zip = result.ok ? readZip(result.bytes) : undefined;

      if (zip?.ok !== true) {
        throw new Error('the book was not written');
      }

      const sheet = await zip.archive.text('xl/worksheets/sheet1.xml');
      const written = await zip.archive.text('xl/workbook.xml');

      return {
        cell: new RegExp(`<c r="${address}"[^>]*>.*?</c>`, 'u').exec(sheet)?.[0],
        names: /<definedNames>.*<\/definedNames>/u.exec(written)?.[0],
        recalculates: written.includes('fullCalcOnLoad="1"'),
      };
    },
  };
};

const sentWith = (rows: readonly (readonly CellValue[])[]): WorkbookStep => ({
  kind: 'setCells',
  sheet: 'Sales',
  cells: [
    {
      ...at('J2'),
      content: {
        kind: 'formula',
        ast: { kind: 'call', name: 'SUM', args: [{ kind: 'number', value: 2 }] },
        kept: rows,
      },
    },
  ],
});

describe('values of formulas the kit cannot compute', () => {
  it('come back when a cleared cell or a deleted row is undone', async () => {
    const sales = await openSales();

    sales.apply(sales.apply(cleared('G3')));

    expect(sales.shown('G3')).toBe('42');

    sales.apply(sales.apply(rowsStep('deleteLines', 3)));

    expect(sales.shown('G3')).toBe('42');
    expect((await sales.saved('G3')).cell).toBe(`<c r="G3"><f>${FORECAST}</f><v>42</v></c>`);
  });

  it('come back with a removed sheet', async () => {
    const sales = await openSales();

    sales.apply(sales.apply({ kind: 'removeSheet', name: 'Sales' }));

    expect(sales.shown('G3')).toBe('42');
  });

  it('stay through a rename of a sheet and its undo', async () => {
    const sales = await openSales((sheet) =>
      sheet.replace(FORECAST, '_xlfn.FORECAST.ETS(Rates!B1,B2:B4,A2:A4)'),
    );

    const back = sales.apply({ kind: 'renameSheet', from: 'Rates', to: 'Fees' });

    expect(sales.shown('G3')).toBe('42');

    expect(await sales.saved('G3')).toMatchObject({
      cell: '<c r="G3"><f>_xlfn.FORECAST.ETS(Fees!B1,B2:B4,A2:A4)</f><v>42</v></c>',
      recalculates: true,
    });

    sales.apply(back);

    expect(sales.shown('G3')).toBe('42');
  });

  it('are written with a request to recalculate once their inputs change', async () => {
    const sales = await openSales();

    expect((await sales.saved('G3')).recalculates).toBe(false);

    sales.apply(typed('B2', 9));

    expect(sales.shown('G3')).toBe('42');

    expect(await sales.saved('G3')).toMatchObject({
      cell: `<c r="G3"><f>${FORECAST}</f><v>42</v></c>`,
      recalculates: true,
    });
  });

  it('are written with the same request once an input is cut', async () => {
    const sales = await openSales();

    sales.moved('B2', 'X1');

    expect(await sales.saved('G3')).toMatchObject({
      cell: '<c r="G3"><f>_xlfn.FORECAST.ETS(X1,B2:B4,A2:A4)</f><v>42</v></c>',
      recalculates: true,
    });
  });

  it('are written with the same request once a name changes and no cell does', async () => {
    const sales = await openSales(
      (sheet) => sheet.replace('B2*Rate', "SUM('[1]Sales:Rates'!B1)*Fee"),
      workbookWith('').replace(
        '</definedNames>',
        '<definedName name="Fee">Rates!$B$1</definedName></definedNames>',
      ),
    );

    sales.changed({
      kind: 'setName',
      name: 'Fee',
      ast: { kind: 'number', value: 5 },
    });

    expect(await sales.saved('C2')).toMatchObject({
      cell: '<c r="C2" s="1"><f>SUM(\'[1]Sales:Rates\'!B1)*Fee</f><v>0.75</v></c>',
      recalculates: true,
    });
  });

  it('are written by a save that comes before the recalculation', async () => {
    const sales = await openSales((sheet) => sheet.replace('</sheetData>', ARRAY_CELLS));

    sales.changed(sales.changed(cleared('G3')));
    sales.changed(rowsStep('insertLines', 6));

    expect((await sales.saved('G3')).cell).toBe(`<c r="G3"><f>${FORECAST}</f><v>42</v></c>`);
    expect((await sales.saved('A8')).cell).toContain('ref="A8:B9"');
    expect((await sales.saved('B9')).cell).toBe('<c r="B9"><v>4</v></c>');
  });

  it('are written after a row is inserted inside the range they read', async () => {
    const sales = await openSales();

    sales.apply(rowsStep('insertLines', 3));

    expect(await sales.saved('G4')).toMatchObject({
      cell: '<c r="G4"><f>_xlfn.FORECAST.ETS(B2,B2:B5,A2:A5)</f><v>42</v></c>',
      recalculates: true,
    });
  });

  it('keep every cell of an array when rows move above it and when it is restored', async () => {
    const sales = await openSales((sheet) => sheet.replace('</sheetData>', ARRAY_CELLS));

    sales.apply(rowsStep('insertLines', 6));

    expect(['A8', 'B8', 'A9', 'B9'].map((cell) => sales.shown(cell))).toEqual(['1', '2', '3', '4']);

    sales.apply(sales.apply(cleared('A8')));

    expect(['A8', 'B8', 'A9', 'B9'].map((cell) => sales.shown(cell))).toEqual(['1', '2', '3', '4']);
    expect((await sales.saved('A8')).cell).toContain('ref="A8:B9"');
  });

  it('settle in two arrays that read each other', async () => {
    const sales = await openSales((sheet) =>
      sheet.replace(
        '</sheetData>',
        '<row r="7"><c r="A7"><f t="array" ref="A7:B7">_xlfn.FORECAST.ETS(D7:E7,1,1)</f><v>1</v></c><c r="B7"><v>2</v></c><c r="D7"><f t="array" ref="D7:E7">_xlfn.FORECAST.ETS(A7:B7,1,1)</f><v>3</v></c><c r="E7"><v>4</v></c></row></sheetData>',
      ),
    );

    sales.apply(rowsStep('insertLines', 6));

    expect(['A8', 'B8', 'D8', 'E8'].map((cell) => sales.shown(cell))).toEqual(['1', '2', '3', '4']);
    expect(sales.calculator.pending).toBe(0);
  });

  it('give way to a value typed inside an array and return when it is cleared', async () => {
    const sales = await openSales((sheet) => sheet.replace('</sheetData>', ARRAY_CELLS));

    sales.apply(typed('B8', 9));

    expect(['A7', 'B7', 'A8', 'B8'].map((cell) => sales.shown(cell))).toEqual([
      '#SPILL!',
      '',
      '',
      '9',
    ]);

    sales.apply(cleared('B8'));

    expect(['A7', 'B7', 'A8', 'B8'].map((cell) => sales.shown(cell))).toEqual(['1', '2', '3', '4']);
  });

  it('come back to an array and its readers when the row that blocked it is deleted', async () => {
    const sales = await openSales((sheet) => sheet.replace('</sheetData>', ARRAY_CELLS));

    sales.apply(typed('B8', 9));

    expect(sales.shown('D7')).toBe('#SPILL!');
    expect((await sales.saved('A7')).cell).toContain('<f t="array" ref="A7">');

    sales.apply(rowsStep('deleteLines', 8));

    expect(['A7', 'B8', 'D7'].map((cell) => sales.shown(cell))).toEqual(['1', '4', '10']);
  });

  it('give way to a result once the name they read can be computed, and return on undo', async () => {
    const sales = await openSales(
      (sheet) => sheet.replace('B2*Rate', 'Span+1'),
      workbookWith('').replace(
        '</definedNames>',
        '<definedName name="Span">SUM(\'[1]Sales:Rates\'!B1)</definedName></definedNames>',
      ),
    );

    const back = sales.apply({
      kind: 'setName',
      name: 'Span',
      ast: { kind: 'number', value: 5 },
    });

    expect(sales.shown('C2')).toBe('600.0%');

    sales.apply(back);

    expect(sales.shown('C2')).toBe('75.0%');
  });

  it('are ignored for a formula the kit computes and refused when their rows differ in length', async () => {
    const sales = await openSales();
    const codec = createStepCodec(sales.book);

    const received = (step: WorkbookStep): WorkbookStep | undefined => {
      const wire: unknown = JSON.parse(JSON.stringify(codec.encode(step)));

      return codec.decode(wire);
    };

    const whole = received(sentWith([[numberValue(999)]]));

    if (whole === undefined) {
      throw new Error('the step was not read back');
    }

    sales.apply(whole);

    expect(sales.shown('J2')).toBe('2');

    expect(
      received(sentWith([[numberValue(1), numberValue(2)], [numberValue(3)]])),
    ).toBeUndefined();

    expect(received(sentWith([[], [numberValue(3)]]))).toBeUndefined();
    expect(received(sentWith([]))).toBeUndefined();
  });

  it('stay with formulas that read a name the kit cannot compute, and the name is saved', async () => {
    const sales = await openSales(
      (sheet) => sheet.replace('B2*Rate', 'Span+1').replace('B3*Rate', 'Later+1'),
      workbookWith('').replace(
        '</definedNames>',
        '<definedName name="Later">Span*2</definedName><definedName name="Span">SUM(\'[1]Sales:Rates\'!B1)</definedName></definedNames>',
      ),
    );

    sales.recalculate();

    expect([sales.shown('C2'), sales.shown('C3')]).toEqual(['75.0%', '25.0%']);

    expect((await sales.saved('C2')).names).toContain(
      '<definedName name="Span">SUM(\'[1]Sales:Rates\'!B1)</definedName>',
    );
  });

  it('stay with formulas that reach a name of one sheet through a name of the book', async () => {
    const sales = await openSales(
      (sheet) => sheet.replace('B2*Rate', 'Later+1').replace('B3*Rate', 'Near+1'),
      workbookWith('').replace(
        '</definedNames>',
        '<definedName name="Later">Sales!Local*2</definedName><definedName name="Local" localSheetId="0">SUM(\'[1]Sales:Rates\'!B1)</definedName><definedName name="Near">Local*2</definedName></definedNames>',
      ),
    );

    sales.recalculate();

    expect([sales.shown('C2'), sales.shown('C3')]).toEqual(['75.0%', '25.0%']);
  });

  it('give way to a result that follows the language of the book', async () => {
    const sales = await openSales(
      (sheet) => sheet.replace('B2*Rate', 'Span/2&amp;&quot;&quot;'),
      workbookWith('').replace(
        '</definedNames>',
        '<definedName name="Span">SUM(\'[1]Sales:Rates\'!B1)</definedName></definedNames>',
      ),
    );

    sales.apply({ kind: 'setName', name: 'Span', ast: { kind: 'number', value: 5 } });

    expect(sales.shown('C2')).toBe('2.5');

    sales.calculator.setLocale(RU_LOCALE);
    sales.recalculate();

    expect(sales.shown('C2')).toBe('2,5');
  });

  it('move with a cut cell and do not follow a copy', async () => {
    const sales = await openSales();

    sales.copied('G3', 'J3');
    sales.moved('G3', 'K3');

    expect([sales.shown('J3'), sales.shown('K3'), sales.shown('G3')]).toEqual(['#NAME?', '42', '']);
  });

  it('reach a book that is built again from the steps', async () => {
    const sales = await openSales();
    const sent = createStepCodec(sales.book);
    const book = createWorkbook();
    const calculator = createCalculator(book);
    const received = createStepCodec(book);
    const stepper = createStepper(book, calculator);

    bookSteps(sales.book, sales.calculator).forEach((step) => {
      const wire: unknown = JSON.parse(JSON.stringify(sent.encode(step)));
      const decoded = received.decode(wire);

      if (decoded === undefined) {
        throw new Error(`the step ${step.kind} was not read back`);
      }

      stepper.apply(decoded);
    });

    calculator.recalculate({ budgetMs: Number.POSITIVE_INFINITY });

    const { row, col } = at('G3');

    expect(createCellEditor(book, calculator).shown(sheetIn(book, 'Sales'), row, col).text).toBe(
      '42',
    );
  });
});
