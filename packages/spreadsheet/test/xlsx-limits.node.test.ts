import { describe, expect, it } from 'vite-plus/test';
import { corpusSource } from './corpus-files';
import { openFile, partOf } from './drivers/xlsx-file';
import { writeZip, type Bytes } from '../src/xlsx';
import { LINKED_BOOK, SALES_SHEET, sheetWith, workbookWith, xlsxPackage } from './xlsx-package';

const SHEET = 'xl/worksheets/sheet1.xml';

const BOOK = 'xl/workbook.xml';

const DATA_TABLE = '<f t="dataTable" ref="B8:B9" dt2D="0" dtr="0" r1="B2"/>';

const WHAT_IF = SALES_SHEET.replace(
  '</sheetData>',
  `<row r="8"><c r="A8"><v>1</v></c><c r="B8">${DATA_TABLE}<v>10</v></c></row><row r="9"><c r="A9"><v>2</v></c><c r="B9"><v>20</v></c></row></sheetData>`,
);

const UNREAD_FORMULAS = {
  [SHEET]: SALES_SHEET.replace('B2*Rate', 'Chain+1').replace('B3*Rate', 'SUM(Sales:Rates!B1)'),
  [BOOK]: workbookWith('').replace(
    '</definedNames>',
    '<definedName name="Chain">Span*2</definedName><definedName name="Span">SUM(Sales:Rates!B1)</definedName></definedNames>',
  ),
};

const PLAIN = {
  'xl/worksheets/_rels/sheet1.xml.rels': undefined,
  'xl/tables/table1.xml': undefined,
};

const openWhatIf = async () => openFile(await xlsxPackage({ [SHEET]: WHAT_IF }));

const RELATIONSHIPS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const OFFICE = 'http://schemas.microsoft.com/office';

const relation = (id: string, type: string, target: string): string =>
  `<Relationship Id="${id}" Type="${type}" Target="${target}"/></Relationships>`;

const anchor = (name: string, content: string): string =>
  `<xdr:twoCellAnchor><xdr:from><xdr:col>3</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>5</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>6</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:sp macro=""><xdr:nvSpPr><xdr:cNvPr id="2" name="${name}"/><xdr:cNvSpPr/></xdr:nvSpPr>${content}</xdr:sp><xdr:clientData/></xdr:twoCellAnchor>`;

const SLICED_PARTS: Readonly<Record<string, (text: string) => string>> = {
  'xl/workbook.xml': (text) =>
    text.replace(
      '</workbook>',
      `<extLst><ext uri="{BBE1A952}" xmlns:x14="${OFFICE}/spreadsheetml/2009/9/main"><x14:slicerCaches><x14:slicerCache r:id="rId20"/></x14:slicerCaches></ext></extLst></workbook>`,
    ),
  'xl/_rels/workbook.xml.rels': (text) =>
    text.replace(
      '</Relationships>',
      relation('rId20', `${OFFICE}/2007/relationships/slicerCache`, 'slicerCaches/cache1.xml'),
    ),
  'xl/worksheets/sheet2.xml': (text) =>
    text.replace(
      '</worksheet>',
      `<drawing r:id="rId8"/><extLst><ext uri="{A8765BA9}" xmlns:x14="${OFFICE}/spreadsheetml/2009/9/main"><x14:slicerList><x14:slicer r:id="rId7"/></x14:slicerList></ext></extLst></worksheet>`,
    ),
  'xl/worksheets/_rels/sheet2.xml.rels': (text) =>
    text
      .replace(
        '</Relationships>',
        relation('rId7', `${OFFICE}/2007/relationships/slicer`, '../slicers/slicer1.xml'),
      )
      .replace(
        '</Relationships>',
        relation('rId8', `${RELATIONSHIPS}/drawing`, '../drawings/drawing1.xml'),
      ),
};

const SLICER_PARTS: Readonly<Record<string, string>> = {
  'xl/slicerCaches/cache1.xml': '<slicerCacheDefinition name="Slicer_Item"/>',
  'xl/slicers/slicer1.xml': '<slicers><slicer name="Item" cache="Slicer_Item"/></slicers>',
  'xl/drawings/drawing1.xml': `<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${anchor('Item', `<a:graphicData uri="${OFFICE}/drawing/2010/slicer"/>`)}${anchor('Note', '')}</xdr:wsDr>`,
};

const openSlicers = async () => {
  const source = corpusSource('pivot-tables');
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  if (source.kind !== 'parts') {
    throw new Error('the corpus book is not a set of parts');
  }

  const parts = source.parts.map(({ name, data }) => ({
    name,
    data: encoder.encode(SLICED_PARTS[name]?.(decoder.decode(data)) ?? decoder.decode(data)),
  }));

  for (const [name, text] of Object.entries(SLICER_PARTS)) {
    parts.push({ name, data: encoder.encode(text) });
  }

  return openFile(await writeZip(parts));
};

describe('what-if tables of a file', () => {
  it('go back to the file while their cells stand as they were', async () => {
    const file = await openWhatIf();

    file.type('B2', '5');

    const bytes = await file.save();

    expect(file.report.items.find((item) => item.code === 'data-tables')).toMatchObject({
      severity: 'info',
      count: 1,
      sheets: ['Sales'],
    });

    expect(await partOf(bytes, SHEET)).toContain(`<c r="B8">${DATA_TABLE}<v>10</v></c>`);
    expect(await partOf(bytes, BOOK)).toContain('fullCalcOnLoad="1"');
  });

  it('go back when their first cell holds no value', async () => {
    const file = await openFile(
      await xlsxPackage({ [SHEET]: WHAT_IF.replace(`${DATA_TABLE}<v>10</v>`, DATA_TABLE) }),
    );

    expect(await partOf(await file.save(), SHEET)).toContain(DATA_TABLE);
  });

  it.each([
    ['a row is inserted', (file: Awaited<ReturnType<typeof openWhatIf>>) => file.insertRow(7)],
    [
      'a result is typed over',
      (file: Awaited<ReturnType<typeof openWhatIf>>) => file.type('B9', '7'),
    ],
    [
      'the input cell is cut',
      (file: Awaited<ReturnType<typeof openWhatIf>>) => file.cut('B2', 'H8'),
    ],
    [
      'another copy of the book is loaded',
      (file: Awaited<ReturnType<typeof openWhatIf>>) => {
        file.restore({ ...file.clear() });
      },
    ],
  ])('become values, and the loss is named, once %s', async (_change, change) => {
    const file = await openWhatIf();

    change(file);

    expect(await file.losses()).toContainEqual({ sheet: 'Sales', reason: 'data-table' });
    expect(await partOf(await file.save({ lossy: true }), SHEET)).not.toContain('dataTable');
  });

  it.each([
    ['an inserted row', (file: Awaited<ReturnType<typeof openWhatIf>>) => file.insertRow(7)],
    ['a cut cell', (file: Awaited<ReturnType<typeof openWhatIf>>) => file.cut('B2', 'H8')],
    [
      'a deleted column of the table',
      (file: Awaited<ReturnType<typeof openWhatIf>>) => file.deleteColumn(3),
    ],
    [
      'a cleared book',
      (file: Awaited<ReturnType<typeof openWhatIf>>) => {
        file.restore(file.clear());
        file.insertRow(7);
      },
    ],
  ])('stay after %s is undone', async (_change, change) => {
    const file = await openWhatIf();

    change(file);
    file.undo();

    expect(await file.losses()).toEqual([]);
    expect(await partOf(await file.save(), SHEET)).toContain(DATA_TABLE);
  });
});

describe('what-if tables beside a table', () => {
  it('stay when a column of the table is renamed', async () => {
    const file = await openWhatIf();

    file.type('B1', 'Count');

    expect(await file.losses()).toEqual([]);
  });
});

describe('formulas of a file the kit cannot read', () => {
  it('go back to the file as they were', async () => {
    const file = await openFile(await xlsxPackage(UNREAD_FORMULAS));

    file.type('B2', '5');

    const again = await openFile(await file.save());

    expect(['C2', 'C3'].map((cell) => again.input(cell))).toEqual([
      '=Chain+1',
      '=SUM(Sales:Rates!B1)',
    ]);
  });

  it.each([
    [
      'a row of another sheet is inserted',
      (file: Awaited<ReturnType<typeof openFile>>) => file.insertRow(1, 'Rates'),
    ],
    [
      'a cell of another sheet is cut',
      (file: Awaited<ReturnType<typeof openFile>>) => file.cut('B1', 'D4', 'Rates'),
    ],
    [
      'a table is renamed',
      (file: Awaited<ReturnType<typeof openFile>>) => {
        file.commit({ kind: 'renameTable', from: 'Orders', to: 'Sold' });
      },
    ],
    [
      'a column of a table is renamed',
      (file: Awaited<ReturnType<typeof openFile>>) => file.type('B1', 'Count'),
    ],
    [
      'a sheet is renamed',
      (file: Awaited<ReturnType<typeof openFile>>) => {
        file.commit({ kind: 'renameSheet', from: 'Rates', to: 'Prices' });
      },
    ],
  ])('become values with every name that reads them once %s', async (_change, change) => {
    const file = await openFile(await xlsxPackage(UNREAD_FORMULAS));

    change(file);

    expect(await file.losses()).toEqual([
      { sheet: 'Sales', reason: 'unread-formula' },
      { sheet: '', reason: 'unread-name', name: 'Chain' },
      { sheet: '', reason: 'unread-name', name: 'Span' },
    ]);

    const bytes = await file.save({ lossy: true });
    const again = await openFile(bytes);

    expect(['C2', 'C3'].map((cell) => again.input(cell))).toEqual(['75%', '25%']);
    expect(await partOf(bytes, BOOK)).not.toMatch(/Span|Chain/u);
  });

  it('are found through a name that another sheet hides', async () => {
    const file = await openFile(
      await xlsxPackage({
        [BOOK]: workbookWith('').replace(
          '</definedNames>',
          '<definedName name="Chain">Span*2</definedName><definedName name="Span">Rates!$B$1</definedName><definedName name="Span" localSheetId="0">SUM(Sales:Rates!B1)</definedName></definedNames>',
        ),
        'xl/worksheets/sheet2.xml': sheetWith(
          '<row r="1"><c r="B1"><v>0.25</v></c><c r="C1"><f>Chain+1</f><v>1.5</v></c><c r="D1"><f>Span+1</f><v>1.25</v></c></row>',
        ),
      }),
    );

    file.insertRow(1);

    expect(await file.losses()).toEqual([
      { sheet: 'Rates', reason: 'unread-formula' },
      { sheet: '', reason: 'unread-name', name: 'Chain' },
      { sheet: 'Sales', reason: 'unread-name', name: 'Span' },
    ]);

    const again = await openFile(await file.save({ lossy: true }));

    expect(['C1', 'D1'].map((cell) => again.input(cell, 'Rates'))).toEqual(['1.5', '=Span+1']);
  });

  it('leave their last result behind when one is typed after the change', async () => {
    const file = await openFile(await xlsxPackage(UNREAD_FORMULAS));

    file.type('H4', '5');
    file.insertRow(1, 'Rates');
    file.type('H4', '=Chain+B2');

    const again = await openFile(await file.save({ lossy: true }));

    expect(again.input('H4')).toBe(file.shown('H4'));
    expect(again.input('H4')).not.toBe('5');
  });

  it('become values in a file written without the original one', async () => {
    const file = await openFile(await xlsxPackage(UNREAD_FORMULAS));
    const again = await openFile(await file.save({ lossy: true, sourced: false }));

    expect(['C2', 'C3'].map((cell) => again.input(cell))).toEqual(['75%', '25%']);
  });
});

describe('shared formulas of a file', () => {
  it('are read when their first cell stands after the cells that share it', async () => {
    const file = await openFile(
      await xlsxPackage({
        [SHEET]: SALES_SHEET.replace(
          '<f t="shared" ref="D2:D4" si="0">B2*2</f>',
          '<f t="shared" si="0"/>',
        ).replace(
          '<c r="D4"><f t="shared" si="0"/>',
          '<c r="D4"><f t="shared" ref="D2:D4" si="0">B4*2</f>',
        ),
      }),
    );

    expect(file.report.items.find((item) => item.code === 'formula-syntax')).toBeUndefined();
    expect(['D2', 'D3', 'D4'].map((cell) => file.input(cell))).toEqual(['=B2*2', '=B3*2', '=B4*2']);
  });

  it('are told apart by their areas when two groups carry one number', async () => {
    const file = await openFile(
      await xlsxPackage({
        ...PLAIN,
        [SHEET]: sheetWith(
          [
            '<row r="1"><c r="A1"><f t="shared" si="0"/><v>1</v></c></row>',
            '<row r="2"><c r="A2"><f t="shared" ref="A1:A2" si="0">B2*2</f><v>2</v></c></row>',
            '<row r="3"><c r="A3"><f t="shared" ref="A3:A4" si="0">C3*3</f><v>3</v></c></row>',
            '<row r="4"><c r="A4"><f t="shared" si="0"/><v>4</v></c></row>',
            '<row r="5"><c r="A5"><f t="shared" si="0"/><v>5</v></c></row>',
          ].join(''),
        ),
      }),
    );

    expect(['A1', 'A2', 'A3', 'A4', 'A5'].map((cell) => file.input(cell))).toEqual([
      '=B1*2',
      '=B2*2',
      '=C3*3',
      '=C4*3',
      '5',
    ]);
  });

  it('keep their values, and the loss is named, when their first cell is gone', async () => {
    const file = await openFile(
      await xlsxPackage({ [SHEET]: SALES_SHEET.replace('si="0">B2*2</f>', 'si="1"/>') }),
    );

    file.type('B2', '5');

    expect(file.kind).toBe('editable');
    expect(await file.losses()).toEqual([{ sheet: 'Sales', reason: 'unread-formula' }]);

    const again = await openFile(await file.save({ lossy: true }));

    expect(['B2', 'D2', 'D3'].map((cell) => again.input(cell))).toEqual(['5', '6', '2']);
  });

  it('do not take the formula of a group that does not cover them', async () => {
    const file = await openFile(
      await xlsxPackage({
        [SHEET]: SALES_SHEET.replace('ref="D2:D4" si="0">B2*2</f>', 'si="0"/>').replace(
          '<c r="D3"><f t="shared" si="0"/>',
          '<c r="D3"><f t="shared" ref="D3:D4" si="0">B3*2</f>',
        ),
      }),
    );

    expect(['D2', 'D3', 'D4'].map((cell) => file.input(cell))).toEqual(['6', '=B3*2', '=B4*2']);

    expect(file.report.items.find((item) => item.code === 'formula-syntax')).toMatchObject({
      count: 1,
    });
  });

  it('take the formula of a group whose area names only its first cell', async () => {
    const file = await openFile(
      await xlsxPackage({ [SHEET]: SALES_SHEET.replace('ref="D2:D4"', 'ref="D2"') }),
    );

    expect(['D2', 'D3', 'D4'].map((cell) => file.input(cell))).toEqual(['=B2*2', '=B3*2', '=B4*2']);
  });

  it('leave no loss behind once every one of them is typed over', async () => {
    const file = await openFile(
      await xlsxPackage({ [SHEET]: SALES_SHEET.replace('si="0">B2*2</f>', 'si="1"/>') }),
    );

    ['D2', 'D3', 'D4'].forEach((cell) => {
      file.type(cell, '9');
    });

    expect(await file.losses()).toEqual([]);
  });

  it('do not count an empty formula as one that could not be read', async () => {
    const file = await openFile(
      await xlsxPackage({
        ...PLAIN,
        [SHEET]: sheetWith('<row r="1"><c r="A1"><f ca="1"/><v>7</v></c></row>'),
      }),
    );

    expect(file.input('A1')).toBe('7');
    expect(await file.losses()).toEqual([]);
  });
});

describe('formulas that read a DDE link', () => {
  it('keep their values through a recalculation and go back to the file', async () => {
    const file = await openFile(await xlsxPackage(LINKED_BOOK));

    file.recalculate();
    file.insertRow(1);

    const bytes = await file.save();
    const again = await openFile(bytes);

    expect(file.kind).toBe('editable');
    expect(['C3', 'C4'].map((cell) => file.shown(cell))).toEqual(['75.0%', '25.0%']);
    expect(['C3', 'C4'].map((cell) => again.input(cell))).toEqual(['=[1]!Price*2', '=Live+1']);

    expect(await partOf(bytes, 'xl/externalLinks/externalLink1.xml')).toBe(
      LINKED_BOOK['xl/externalLinks/externalLink1.xml'],
    );
  });

  it('become values in a file written without the original one', async () => {
    const file = await openFile(await xlsxPackage(LINKED_BOOK));
    const again = await openFile(await file.save({ lossy: true, sourced: false }));

    expect(['C2', 'C3'].map((cell) => again.input(cell))).toEqual(['75%', '25%']);
  });
});

describe('extensions of the workbook part', () => {
  const NAMESPACES = 'xmlns:x14="urn:fourteen" xmlns:x15=\'urn:fifteen\'';

  const saved = async (tail: string): Promise<string> => {
    const file = await openFile(
      await xlsxPackage({
        [BOOK]: workbookWith('')
          .replace('<workbook ', `<workbook ${NAMESPACES} `)
          .replace('</workbook>', `${tail}</workbook>`),
      }),
    );

    file.type('B2', '5');
    return partOf(await file.save(), BOOK);
  };

  it('go back to the file with the prefixes they use', async () => {
    const extension =
      '<ext uri="{46BE6895}"><x15:slicerCaches><x14:slicerCache r:id="rId9"/></x15:slicerCaches></ext></extLst>';

    const text = await saved(`<extLst>${extension}`);

    expect(text).toContain(`<extLst ${NAMESPACES}`);
    expect(text.endsWith(`${extension}</workbook>`)).toBe(true);
  });

  it.each([
    ['a comment after them', '<extLst><ext uri="{1}"/></extLst><!-- </extLst> -->'],
    [
      'a list of their own inside',
      '<extLst><ext uri="{1}"><x15:view><x15:extLst><ext uri="{2}"/></x15:extLst></x15:view></ext></extLst>',
    ],
  ])('go back whole with %s', async (_case, tail) => {
    const text = await saved(tail);

    expect(text.match(/<ext /gu)).toHaveLength(tail.match(/<ext /gu)?.length ?? 0);
    expect(text).toMatch(/<\/extLst><\/workbook>$/u);
  });
});

describe('slicers of a pivot', () => {
  const PLACES = [
    'xl/workbook.xml',
    'xl/_rels/workbook.xml.rels',
    'xl/worksheets/sheet2.xml',
    'xl/worksheets/_rels/sheet2.xml.rels',
    'xl/drawings/drawing1.xml',
    'xl/slicers/slicer1.xml',
    'xl/slicerCaches/cache1.xml',
  ];

  const mentions = async (bytes: Bytes): Promise<readonly boolean[]> =>
    Promise.all(PLACES.map(async (part) => (await partOf(bytes, part)).includes('slicer')));

  it('go back to the file while the pivot stands', async () => {
    const file = await openSlicers();

    file.type('H20', '5', 'Report');

    expect(await mentions(await file.save())).toEqual(PLACES.map(() => true));
  });

  it('leave the file together, and the loss is named, once the pivot is gone', async () => {
    const file = await openSlicers();

    file.commit({ kind: 'setPivot', sheet: 'Report', name: 'PivotTable1', pivot: undefined });

    expect(await file.losses()).toContainEqual({ sheet: '', reason: 'book-extensions' });

    const bytes = await file.save({ lossy: true });

    expect(await mentions(bytes)).toEqual(PLACES.map(() => false));
    expect(await partOf(bytes, 'xl/drawings/drawing1.xml')).toContain('name="Note"');
  });
});
