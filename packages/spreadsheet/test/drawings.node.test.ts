import { describe, expect, it } from 'vite-plus/test';
import {
  DrawingAnchorKind,
  DrawingKind,
  DrawingPlacement,
  SheetChartBubbleMeasure,
  SheetChartGaps,
  SheetChartKind,
  SheetChartMark,
  SheetChartQuote,
  SheetChartSeriesAxis,
  SheetChartStacking,
  StepKind,
  bringToFront,
  chartAnchorAt,
  changeChart,
  pictureAnchorAt,
  createStepper,
  insertDrawing,
  placeDrawing,
  printFormula,
  removeDrawing,
  sendToBack,
  type DrawingAnchor,
  type FormulaNode,
  type SheetChart,
  type SheetDrawing,
  type SheetLayout,
} from '../src/core';
import { readWorkbook, readZip, writeWorkbook, type Bytes } from '../src/xlsx';
import { SALES_SHEET, xlsxPackage } from './xlsx-package';

interface DrawnBook {
  readonly drawings: readonly SheetDrawing[];
  readonly apply: ReturnType<typeof createStepper>;
  readonly place: (id: string, anchor: DrawingAnchor) => void;
  readonly remove: (id: string) => void;
  readonly insert: (drawing: SheetDrawing) => void;
  readonly front: (id: string) => void;
  readonly back: (id: string) => void;
  readonly edit: (id: string, chart: SheetChart) => void;
  readonly layout: () => SheetLayout;
  readonly saved: () => Promise<readonly SheetDrawing[]>;
  readonly part: (path: string) => Promise<string>;
}

const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

const PACKAGE = 'http://schemas.openxmlformats.org/package/2006/relationships';

const SPREADSHEET_DRAWING = 'http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing';

const DRAWING = 'http://schemas.openxmlformats.org/drawingml/2006/main';

const CHART = 'http://schemas.openxmlformats.org/drawingml/2006/chart';

const MARKUP = 'http://schemas.openxmlformats.org/markup-compatibility/2006';

const mark = (col: number, row: number, colOff = 0, rowOff = 0): string =>
  `<xdr:col>${String(col)}</xdr:col><xdr:colOff>${String(colOff)}</xdr:colOff><xdr:row>${String(row)}</xdr:row><xdr:rowOff>${String(rowOff)}</xdr:rowOff>`;

const frame = (id: number, name: string, relation: string): string =>
  `<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${String(id)}" name="${name}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm/><a:graphic><a:graphicData uri="${CHART}"><c:chart r:id="${relation}"/></a:graphicData></a:graphic></xdr:graphicFrame>`;

const DRAWING_PART = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="${SPREADSHEET_DRAWING}" xmlns:a="${DRAWING}" xmlns:c="${CHART}" xmlns:r="${OFFICE}" xmlns:mc="${MARKUP}"><xdr:oneCellAnchor><xdr:from>${mark(3, 1, 9525, 19050)}</xdr:from><xdr:ext cx="952500" cy="476250"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo" descr="Company logo"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId1"/></xdr:blipFill><xdr:spPr/></xdr:pic><xdr:clientData/></xdr:oneCellAnchor><xdr:twoCellAnchor><xdr:from>${mark(0, 6)}</xdr:from><xdr:to>${mark(4, 12)}</xdr:to>${frame(3, 'Sales chart', 'rId2')}<xdr:clientData/></xdr:twoCellAnchor><xdr:twoCellAnchor editAs="oneCell"><xdr:from>${mark(5, 2)}</xdr:from><xdr:to>${mark(8, 6)}</xdr:to><xdr:sp macro="" textlink=""><xdr:nvSpPr><xdr:cNvPr id="4" name="Note"/><xdr:cNvSpPr/></xdr:nvSpPr><xdr:spPr/></xdr:sp><xdr:clientData/></xdr:twoCellAnchor><xdr:absoluteAnchor><xdr:pos x="190500" y="95250"/><xdr:ext cx="1905000" cy="952500"/>${frame(5, 'Mixed', 'rId3')}<xdr:clientData/></xdr:absoluteAnchor><mc:AlternateContent><mc:Choice Requires="cx1"><xdr:twoCellAnchor editAs="absolute"><xdr:from>${mark(10, 0)}</xdr:from><xdr:to>${mark(14, 4)}</xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="6" name="Waterfall"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm/><a:graphic><a:graphicData uri="http://schemas.microsoft.com/office/drawing/2014/chartex"><cx:chart xmlns:cx="http://schemas.microsoft.com/office/drawing/2014/chartex" r:id="rId4"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor></mc:Choice><mc:Fallback><xdr:twoCellAnchor><xdr:from>${mark(10, 0)}</xdr:from><xdr:to>${mark(14, 4)}</xdr:to><xdr:sp macro="" textlink=""><xdr:nvSpPr><xdr:cNvPr id="7" name="Fallback"/><xdr:cNvSpPr/></xdr:nvSpPr><xdr:spPr/></xdr:sp><xdr:clientData/></xdr:twoCellAnchor></mc:Fallback></mc:AlternateContent></xdr:wsDr>`;

const series = (index: number, name: string, values: string): string =>
  `<c:ser><c:idx val="${String(index)}"/><c:order val="${String(index)}"/><c:tx><c:strRef><c:f>${name}</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>Cached</c:v></c:pt></c:strCache></c:strRef></c:tx><c:cat><c:strRef><c:f>Sales!$A$2:$A$4</c:f></c:strRef></c:cat><c:val><c:numRef><c:f>${values}</c:f></c:numRef></c:val></c:ser>`;

const COLUMN_CHART = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="${CHART}" xmlns:a="${DRAWING}"><c:chart><c:title><c:tx><c:rich><a:bodyPr/><a:p><a:r><a:t>Sales </a:t></a:r><a:r><a:t>by item</a:t></a:r></a:p></c:rich></c:tx></c:title><c:autoTitleDeleted val="0"/><c:plotArea><c:barChart><c:barDir val="col"/><c:grouping val="stacked"/>${series(0, 'Sales!$B$1', 'Sales!$B$2:$B$4')}${series(1, 'Sales!$D$1', 'Sales!$D$2:$D$4')}<c:overlap val="100"/></c:barChart><c:catAx><c:title><c:tx><c:rich><a:p><a:r><a:t>Axis</a:t></a:r></a:p></c:rich></c:tx></c:title></c:catAx></c:plotArea><c:legend><c:legendPos val="b"/></c:legend><c:dispBlanksAs val="span"/></c:chart></c:chartSpace>`;

const COMBO_CHART = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="${CHART}"><c:chart><c:autoTitleDeleted val="1"/><c:plotArea><c:barChart><c:barDir val="bar"/></c:barChart><c:lineChart/></c:plotArea></c:chart></c:chartSpace>`;

const mixedXml = (groups: string): string =>
  `<?xml version="1.0"?><c:chartSpace xmlns:c="${CHART}"><c:chart><c:plotArea>${groups}<c:catAx><c:axId val="1"/><c:crossAx val="2"/></c:catAx><c:valAx><c:axId val="2"/><c:crossAx val="1"/></c:valAx><c:valAx><c:axId val="4"/><c:crossAx val="3"/></c:valAx><c:catAx><c:axId val="3"/><c:crossAx val="4"/></c:catAx></c:plotArea></c:chart></c:chartSpace>`;

const PRIMARY = '<c:axId val="1"/><c:axId val="2"/>';

const SECONDARY = '<c:axId val="3"/><c:axId val="4"/>';

const columnsXml = (grouping: string, content: string, axes: string): string =>
  `<c:barChart><c:barDir val="col"/><c:grouping val="${grouping}"/>${content}${axes}</c:barChart>`;

const linesXml = (grouping: string, content: string, axes: string): string =>
  `<c:lineChart><c:grouping val="${grouping}"/>${content}${axes}</c:lineChart>`;

const seriesPair = (from: number): string =>
  series(from, 'Sales!$B$1', 'Sales!$B$2:$B$4') + series(from + 1, 'Sales!$D$1', 'Sales!$D$2:$D$4');

const quoteXml = (order: number, column: string): string =>
  series(order, `Sales!$${column}$1`, `Sales!$${column}$2:$${column}$4`);

const radarXml = (style: string): string =>
  mixedXml(
    `<c:radarChart><c:radarStyle val="${style}"/>${series(0, 'Sales!$B$1', 'Sales!$B$2:$B$4')}${PRIMARY}</c:radarChart>`,
  );

const DRAWING_RELATIONSHIPS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${PACKAGE}"><Relationship Id="rId1" Type="${OFFICE}/image" Target="../media/image1.png"/><Relationship Id="rId2" Type="${OFFICE}/chart" Target="../charts/chart1.xml"/><Relationship Id="rId3" Type="${OFFICE}/chart" Target="../charts/chart2.xml"/><Relationship Id="rId4" Type="http://schemas.microsoft.com/office/2014/relationships/chartEx" Target="../charts/chartEx1.xml"/></Relationships>`;

const SHEET_RELATIONSHIPS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${PACKAGE}"><Relationship Id="rId1" Type="${OFFICE}/table" Target="../tables/table1.xml"/><Relationship Id="rId2" Type="${OFFICE}/hyperlink" Target="https://example.com/" TargetMode="External"/><Relationship Id="rId3" Type="${OFFICE}/drawing" Target="../drawings/drawing1.xml"/></Relationships>`;

const PICTURE = 'not really a png';

const PIXELS = new Uint8Array([1, 2, 3]);

const partOf = async (bytes: Bytes, path: string): Promise<string> => {
  const zip = readZip(bytes);

  if (!zip.ok || !zip.archive.has(path)) {
    throw new Error(`${path} is not in the package`);
  }
  return zip.archive.text(path);
};

const drawingsOf = async (
  changes: Readonly<Record<string, string | undefined>> = {},
): Promise<DrawnBook> => {
  const read = await readWorkbook(
    await xlsxPackage({
      'xl/worksheets/sheet1.xml': SALES_SHEET.replace(
        '<tableParts',
        '<drawing r:id="rId3"/><tableParts',
      ),
      'xl/worksheets/_rels/sheet1.xml.rels': SHEET_RELATIONSHIPS,
      'xl/drawings/drawing1.xml': DRAWING_PART,
      'xl/drawings/_rels/drawing1.xml.rels': DRAWING_RELATIONSHIPS,
      'xl/media/image1.png': PICTURE,
      'xl/charts/chart1.xml': COLUMN_CHART,
      'xl/charts/chart2.xml': COMBO_CHART,
      'xl/charts/chartEx1.xml': '<cx:chartSpace/>',
      ...changes,
    }),
  );

  if (read.kind === 'rejected') {
    throw new Error(`the package was rejected: ${read.reason}`);
  }

  const sheet = read.book.sheet('Sales');

  if (sheet === undefined) {
    throw new Error('Sales is missing');
  }

  const written = async (): Promise<Bytes> => {
    const result = await writeWorkbook(read.book, read.calculator, { source: read.source });

    if (!result.ok) {
      throw new Error('the workbook was refused');
    }
    return result.bytes;
  };

  return {
    get drawings() {
      return sheet.layout.drawings;
    },
    apply: createStepper(read.book, read.calculator),
    place: (id, anchor) => {
      sheet.layout = placeDrawing(sheet.layout, id, anchor);
    },
    remove: (id) => {
      sheet.layout = removeDrawing(sheet.layout, id);
    },
    insert: (drawing) => {
      sheet.layout = insertDrawing(sheet.layout, drawing);
    },
    front: (id) => {
      sheet.layout = bringToFront(sheet.layout, id);
    },
    back: (id) => {
      sheet.layout = sendToBack(sheet.layout, id);
    },
    edit: (id, chart) => {
      sheet.layout = changeChart(sheet.layout, id, chart);
    },
    layout: () => sheet.layout,
    part: async (path) => partOf(await written(), path),
    saved: async () => {
      const again = await readWorkbook(await written());

      if (again.kind === 'rejected') {
        throw new Error('the written package was rejected');
      }
      return again.book.sheet('Sales')?.layout.drawings ?? [];
    },
  };
};

const withPhoto = async (part: string): Promise<string> => {
  const book = await drawingsOf({ 'xl/drawings/drawing1.xml': part });

  book.insert({
    id: 'new',
    name: 'Photo',
    alt: '',
    anchor: pictureAnchorAt(0, 0, { width: 10, height: 10 }),
    content: { kind: DrawingKind.Picture, media: 'new', type: 'image/png', bytes: PIXELS },
  });

  return book.part('xl/drawings/drawing1.xml');
};

const formula = (node: FormulaNode | string | undefined): string | undefined =>
  node === undefined || typeof node === 'string' ? node : printFormula(node);

const chartOf = (drawing: SheetDrawing | undefined): SheetChart => {
  if (drawing?.content.kind !== DrawingKind.Chart) {
    throw new Error('the drawing is not a chart');
  }
  return drawing.content.chart;
};

const seriesPlaces = (chart: SheetChart) =>
  chart.series.map((entry) => [formula(entry.values), entry.mark, entry.axis]);

const seriesTexts = (chart: SheetChart) =>
  chart.series.map((entry) => ({
    name: formula(entry.name),
    categories: formula(entry.categories),
    values: formula(entry.values),
  }));

describe('sheet drawings', () => {
  it('reads pictures, charts and foreign shapes with their anchors in pixels', async () => {
    const { drawings } = await drawingsOf();

    expect(drawings.map((drawing) => [drawing.id, drawing.name, drawing.content.kind])).toEqual([
      ['xl/drawings/drawing1.xml#2', 'Logo', DrawingKind.Picture],
      ['xl/drawings/drawing1.xml#3', 'Sales chart', DrawingKind.Chart],
      ['xl/drawings/drawing1.xml#4', 'Note', DrawingKind.Foreign],
      ['xl/drawings/drawing1.xml#5', 'Mixed', DrawingKind.Foreign],
      ['xl/drawings/drawing1.xml#6', 'Waterfall', DrawingKind.Foreign],
    ]);

    expect(drawings.map((drawing) => drawing.anchor)).toEqual([
      {
        kind: DrawingAnchorKind.Cell,
        from: { row: 1, col: 3, dx: 1, dy: 2 },
        width: 100,
        height: 50,
      },
      {
        kind: DrawingAnchorKind.Cells,
        placement: DrawingPlacement.TwoCell,
        from: { row: 6, col: 0, dx: 0, dy: 0 },
        to: { row: 12, col: 4, dx: 0, dy: 0 },
      },
      {
        kind: DrawingAnchorKind.Cells,
        placement: DrawingPlacement.OneCell,
        from: { row: 2, col: 5, dx: 0, dy: 0 },
        to: { row: 6, col: 8, dx: 0, dy: 0 },
      },
      { kind: DrawingAnchorKind.Point, x: 20, y: 10, width: 200, height: 100 },
      {
        kind: DrawingAnchorKind.Cells,
        placement: DrawingPlacement.Absolute,
        from: { row: 0, col: 10, dx: 0, dy: 0 },
        to: { row: 4, col: 14, dx: 0, dy: 0 },
      },
    ]);

    const [picture] = drawings;

    expect(picture?.alt).toBe('Company logo');

    expect(
      picture?.content.kind === DrawingKind.Picture && {
        media: picture.content.media,
        type: picture.content.type,
        text: new TextDecoder().decode(picture.content.bytes),
      },
    ).toEqual({ media: 'xl/media/image1.png', type: 'image/png', text: PICTURE });
  });

  it('reads the kind, title, legend, stacking, gaps and series formulas of a chart', async () => {
    const { drawings } = await drawingsOf();
    const chart = chartOf(drawings[1]);

    expect({ ...chart, series: seriesTexts(chart) }).toEqual({
      kind: SheetChartKind.Column,
      title: 'Sales by item',
      legend: true,
      stacking: SheetChartStacking.Stacked,
      gaps: SheetChartGaps.Connect,
      hole: undefined,
      series: [
        { name: 'Sales!$B$1', categories: 'Sales!$A$2:$A$4', values: 'Sales!$B$2:$B$4' },
        { name: 'Sales!$D$1', categories: 'Sales!$A$2:$A$4', values: 'Sales!$D$2:$D$4' },
      ],
    });
  });

  it('labels combined plots, shapes and chartEx frames instead of reading them', async () => {
    const { drawings } = await drawingsOf();

    expect(
      drawings.map((drawing) =>
        drawing.content.kind === DrawingKind.Foreign ? drawing.content.label : undefined,
      ),
    ).toEqual([undefined, undefined, 'sp', 'combo', 'chartEx']);
  });

  it('reads bars, doughnuts, scatter plots and literal series names', async () => {
    const doughnut = `<?xml version="1.0"?><c:chartSpace xmlns:c="${CHART}"><c:chart><c:plotArea><c:doughnutChart><c:ser><c:tx><c:v>Share</c:v></c:tx><c:val><c:numRef><c:f>Sales!$B$2:$B$4</c:f></c:numRef></c:val></c:ser><c:holeSize val="75%"/></c:doughnutChart></c:plotArea></c:chart></c:chartSpace>`;

    const scatter = `<?xml version="1.0"?><c:chartSpace xmlns:c="${CHART}"><c:chart><c:plotArea><c:scatterChart><c:ser><c:xVal><c:numRef><c:f>Sales!$B$2:$B$4</c:f></c:numRef></c:xVal><c:yVal><c:numRef><c:f>Sales!$D$2:$D$4</c:f></c:numRef></c:yVal></c:ser></c:scatterChart></c:plotArea><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>`;

    const { drawings } = await drawingsOf({
      'xl/charts/chart1.xml': doughnut,
      'xl/charts/chart2.xml': scatter,
    });

    const ring = chartOf(drawings[1]);

    expect([ring.kind, ring.hole, ring.legend, ring.title, seriesTexts(ring)]).toEqual([
      SheetChartKind.Doughnut,
      0.75,
      false,
      undefined,
      [{ name: 'Share', categories: undefined, values: 'Sales!$B$2:$B$4' }],
    ]);

    const points = chartOf(drawings[3]);

    expect([points.kind, points.gaps, seriesTexts(points)]).toEqual([
      SheetChartKind.Scatter,
      SheetChartGaps.Break,
      [{ name: undefined, categories: 'Sales!$B$2:$B$4', values: 'Sales!$D$2:$D$4' }],
    ]);
  });

  it('keeps the name of a series whose data label takes its text from another cell', async () => {
    const label =
      '<c:dLbls><c:dLbl><c:idx val="0"/><c:tx><c:strRef><c:f>Sales!$A$3</c:f></c:strRef></c:tx></c:dLbl></c:dLbls>';

    const { drawings } = await drawingsOf({
      'xl/charts/chart1.xml': COLUMN_CHART.replace('<c:cat>', `${label}<c:cat>`),
    });

    expect(seriesTexts(chartOf(drawings[1])).map(({ name }) => name)).toEqual([
      'Sales!$B$1',
      'Sales!$D$1',
    ]);
  });

  it('reads stacked columns with a line on the second scale in the order of the series', async () => {
    const line =
      '<c:trendline><c:trendlineType val="poly"/><c:order val="9"/></c:trendline><c:cat>';

    const { drawings } = await drawingsOf({
      'xl/charts/chart2.xml': mixedXml(
        columnsXml(
          'stacked',
          series(0, 'Sales!$B$1', 'Sales!$B$2:$B$4') + series(2, 'Sales!$D$1', 'Sales!$D$2:$D$4'),
          PRIMARY,
        ) +
          linesXml(
            'standard',
            series(1, 'Sales!$C$1', 'Sales!$C$2:$C$4').replace('<c:cat>', line),
            SECONDARY,
          ),
      ),
    });

    const chart = chartOf(drawings[3]);

    expect([chart.kind, chart.stacking]).toEqual([
      SheetChartKind.Column,
      SheetChartStacking.Stacked,
    ]);

    expect(seriesPlaces(chart)).toEqual([
      ['Sales!$B$2:$B$4', undefined, undefined],
      ['Sales!$C$2:$C$4', SheetChartMark.Line, SheetChartSeriesAxis.Secondary],
      ['Sales!$D$2:$D$4', undefined, undefined],
    ]);
  });

  it('takes the kind from the stacked plot and lets a single series join any stacking', async () => {
    const { drawings } = await drawingsOf({
      'xl/charts/chart1.xml': mixedXml(
        linesXml('standard', series(0, 'Sales!$B$1', 'Sales!$B$2:$B$4'), PRIMARY) +
          columnsXml(
            'percentStacked',
            series(1, 'Sales!$C$1', 'Sales!$C$2:$C$4') + series(2, 'Sales!$D$1', 'Sales!$D$2:$D$4'),
            PRIMARY,
          ),
      ),
      'xl/charts/chart2.xml': mixedXml(
        columnsXml(
          'stacked',
          series(0, 'Sales!$B$1', 'Sales!$B$2:$B$4') + series(1, 'Sales!$C$1', 'Sales!$C$2:$C$4'),
          PRIMARY,
        ) + columnsXml('clustered', series(2, 'Sales!$D$1', 'Sales!$D$2:$D$4'), SECONDARY),
      ),
    });

    const shares = chartOf(drawings[1]);

    expect([shares.kind, shares.stacking]).toEqual([
      SheetChartKind.Column,
      SheetChartStacking.Percent,
    ]);

    expect(seriesPlaces(shares)[0]).toEqual(['Sales!$B$2:$B$4', SheetChartMark.Line, undefined]);

    const scales = chartOf(drawings[3]);

    expect(scales.stacking).toBe(SheetChartStacking.Stacked);

    expect(seriesPlaces(scales)[2]).toEqual([
      'Sales!$D$2:$D$4',
      undefined,
      SheetChartSeriesAxis.Secondary,
    ]);
  });

  it('reads radar charts and fills the ones the file fills', async () => {
    const book = await drawingsOf({
      'xl/charts/chart1.xml': radarXml('marker'),
      'xl/charts/chart2.xml': radarXml('filled'),
    });

    const [, plain, , filled] = book.drawings;
    const chart = chartOf(filled);

    expect([chartOf(plain).kind, chart.kind]).toEqual([SheetChartKind.Radar, SheetChartKind.Radar]);

    expect([seriesPlaces(chartOf(plain)), seriesPlaces(chart)]).toEqual([
      [['Sales!$B$2:$B$4', undefined, undefined]],
      [['Sales!$B$2:$B$4', SheetChartMark.Area, undefined]],
    ]);

    book.edit(filled?.id ?? '', { ...chart, title: 'Traits' });

    const saved = await book.saved();

    expect(chartOf(saved[3])).toEqual({ ...chart, title: 'Traits' });
  });

  it('reads the sizes of a bubble chart, writes them back and moves them with the cells', async () => {
    const book = await drawingsOf({
      'xl/charts/chart1.xml': `<?xml version="1.0"?><c:chartSpace xmlns:c="${CHART}"><c:chart><c:plotArea><c:bubbleChart><c:ser><c:idx val="0"/><c:order val="0"/><c:xVal><c:numRef><c:f>Sales!$B$2:$B$4</c:f></c:numRef></c:xVal><c:yVal><c:numRef><c:f>Sales!$C$2:$C$4</c:f></c:numRef></c:yVal><c:bubbleSize><c:numRef><c:f>Sales!$D$2:$D$4</c:f></c:numRef></c:bubbleSize></c:ser><c:bubbleScale val="50"/><c:sizeRepresents val="w"/>${PRIMARY}</c:bubbleChart></c:plotArea></c:chart></c:chartSpace>`,
    });

    const [, drawing] = book.drawings;
    const chart = chartOf(drawing);

    expect(chart.kind).toBe(SheetChartKind.Bubble);
    expect(chart.bubbles).toEqual({ scale: 0.5, by: SheetChartBubbleMeasure.Width });

    book.edit(drawing?.id ?? '', { ...chart, title: 'Shops' });

    const [, saved] = await book.saved();

    expect(chartOf(saved)).toEqual({ ...chart, title: 'Shops' });

    book.apply.apply({ kind: 'insertLines', sheet: 'Sales', axis: 'rows', at: 0, count: 1 });

    const [moved] = chartOf(book.drawings[1]).series;

    expect([moved?.categories, moved?.values, moved?.sizes].map(formula)).toEqual([
      'Sales!$B$3:$B$5',
      'Sales!$C$3:$C$5',
      'Sales!$D$3:$D$5',
    ]);
  });

  it('reads prices with their volume, takes the roles from the order and writes them back', async () => {
    const quotes = [
      quoteXml(1, 'B'),
      quoteXml(4, 'C').replace('<c:order val="4"/>', '<c:order val="2"/>'),
      quoteXml(3, 'D'),
    ].join('');

    const book = await drawingsOf({
      'xl/charts/chart1.xml': mixedXml(
        columnsXml('clustered', series(0, 'Sales!$B$1', 'Sales!$B$2:$B$4'), PRIMARY) +
          `<c:stockChart>${quotes}<c:hiLowLines/>${SECONDARY}</c:stockChart>`,
      ),
      'xl/charts/chart2.xml': mixedXml(
        `<c:stockChart>${quoteXml(0, 'B')}${quoteXml(1, 'C')}${PRIMARY}</c:stockChart>`,
      ),
    });

    const [, drawing, , broken] = book.drawings;
    const chart = chartOf(drawing);

    expect(chart.kind).toBe(SheetChartKind.Stock);

    expect(chart.series.map((entry) => [entry.mark, entry.axis, entry.quote])).toEqual([
      [SheetChartMark.Column, undefined, undefined],
      [undefined, SheetChartSeriesAxis.Secondary, SheetChartQuote.High],
      [undefined, SheetChartSeriesAxis.Secondary, SheetChartQuote.Low],
      [undefined, SheetChartSeriesAxis.Secondary, SheetChartQuote.Close],
    ]);

    expect(seriesPlaces(chart).map(([values]) => values)).toEqual([
      'Sales!$B$2:$B$4',
      'Sales!$B$2:$B$4',
      'Sales!$C$2:$C$4',
      'Sales!$D$2:$D$4',
    ]);

    expect(broken?.content).toEqual({ kind: DrawingKind.Foreign, label: 'stockChart' });

    book.edit(drawing?.id ?? '', { ...chart, title: 'Shares' });

    expect(chartOf((await book.saved())[1])).toEqual({ ...chart, title: 'Shares' });
  });

  it('writes the opening price first and reads the candles back', async () => {
    const book = await drawingsOf({
      'xl/charts/chart1.xml': mixedXml(
        `<c:stockChart>${['B', 'C', 'D', 'B'].map((column, index) => quoteXml(index, column)).join('')}${PRIMARY}</c:stockChart>`,
      ),
    });

    const [, drawing] = book.drawings;
    const chart = chartOf(drawing);

    book.edit(drawing?.id ?? '', { ...chart, series: chart.series.toReversed() });

    expect(chartOf((await book.saved())[1])).toEqual(chart);
  });

  it('labels a combined plot whose parts are stacked in different ways', async () => {
    const { drawings } = await drawingsOf({
      'xl/charts/chart1.xml': mixedXml(
        columnsXml('stacked', seriesPair(0), PRIMARY) +
          linesXml('stacked', seriesPair(2), SECONDARY),
      ),
      'xl/charts/chart2.xml': mixedXml(
        columnsXml('stacked', seriesPair(0), PRIMARY) +
          columnsXml('clustered', seriesPair(2), SECONDARY),
      ),
    });

    expect([drawings[1]?.content, drawings[3]?.content]).toEqual([
      { kind: DrawingKind.Foreign, label: 'combo' },
      { kind: DrawingKind.Foreign, label: 'combo' },
    ]);
  });

  it('labels a combined plot that would lose the labels or the bars of a part', async () => {
    const other = series(1, 'Sales!$C$1', 'Sales!$C$2:$C$4').replaceAll('$A$', '$D$');

    const columns = columnsXml(
      'stacked',
      series(0, 'Sales!$B$1', 'Sales!$B$2:$B$4') + series(2, 'Sales!$D$1', 'Sales!$D$2:$D$4'),
      PRIMARY,
    );

    const { drawings } = await drawingsOf({
      'xl/charts/chart1.xml': mixedXml(columns + linesXml('standard', other, SECONDARY)),
      'xl/charts/chart2.xml': mixedXml(columns + columnsXml('clustered', other, PRIMARY)),
    });

    expect([drawings[1]?.content, drawings[3]?.content]).toEqual([
      { kind: DrawingKind.Foreign, label: 'combo' },
      { kind: DrawingKind.Foreign, label: 'combo' },
    ]);
  });

  it('draws a combined plot whose other categories the file hides', async () => {
    const lines = linesXml(
      'standard',
      series(1, 'Sales!$C$1', 'Sales!$C$2:$C$4').replaceAll('$A$', '$D$'),
      SECONDARY,
    );

    const { drawings } = await drawingsOf({
      'xl/charts/chart1.xml': mixedXml(
        columnsXml('clustered', series(0, 'Sales!$B$1', 'Sales!$B$2:$B$4'), PRIMARY) + lines,
      ).replace('<c:catAx><c:axId val="3"/>', '<c:catAx><c:axId val="3"/><c:delete val="1"/>'),
    });

    expect(chartOf(drawings[1]).series[1]?.axis).toBe(SheetChartSeriesAxis.Secondary);
  });

  it('keeps a changed chart without series a chart', async () => {
    const book = await drawingsOf({
      'xl/charts/chart1.xml': mixedXml(columnsXml('clustered', '', PRIMARY)),
    });

    const [, drawing] = book.drawings;
    const chart = chartOf(drawing);

    book.edit(drawing?.id ?? '', { ...chart, title: 'Soon' });

    const [, saved] = await book.saved();

    expect(chartOf(saved)).toEqual({ ...chart, series: [], title: 'Soon' });
  });

  it('writes a changed combined chart with both scales and reads it back', async () => {
    const book = await drawingsOf({
      'xl/charts/chart1.xml': mixedXml(
        columnsXml(
          'stacked',
          series(0, 'Sales!$B$1', 'Sales!$B$2:$B$4') + series(1, 'Sales!$C$1', 'Sales!$C$2:$C$4'),
          PRIMARY,
        ) + linesXml('standard', series(2, 'Sales!$D$1', 'Sales!$D$2:$D$4'), SECONDARY),
      ),
    });

    const [, drawing] = book.drawings;
    const chart = chartOf(drawing);

    book.edit(drawing?.id ?? '', { ...chart, title: 'Sales and margin' });

    const [, saved] = await book.saved();

    expect(chartOf(saved)).toEqual({ ...chart, title: 'Sales and margin' });
  });

  it('keeps the look and the scale of a series when its cells move', async () => {
    const book = await drawingsOf({
      'xl/charts/chart1.xml': mixedXml(
        columnsXml('clustered', series(0, 'Sales!$B$1', 'Sales!$B$2:$B$4'), PRIMARY) +
          linesXml('standard', series(1, 'Sales!$D$1', 'Sales!$D$2:$D$4'), SECONDARY),
      ),
    });

    book.apply.apply({ kind: 'insertLines', sheet: 'Sales', axis: 'rows', at: 0, count: 1 });

    expect(seriesPlaces(chartOf(book.drawings[1]))).toEqual([
      ['Sales!$B$3:$B$5', undefined, undefined],
      ['Sales!$D$3:$D$5', SheetChartMark.Line, SheetChartSeriesAxis.Secondary],
    ]);
  });

  it('keeps a picture without readable bytes as a foreign drawing', async () => {
    const { drawings } = await drawingsOf({ 'xl/media/image1.png': undefined });

    expect(drawings[0]?.content).toEqual({ kind: DrawingKind.Foreign, label: 'picture' });
  });

  it('moves anchors and series with inserted and deleted rows and undoes the move', async () => {
    const book = await drawingsOf();
    const before = book.drawings;

    const inserted = book.apply.apply({
      kind: 'insertLines',
      sheet: 'Sales',
      axis: 'rows',
      at: 3,
      count: 2,
    });

    expect(book.drawings.map((drawing) => drawing.anchor)).toEqual([
      before[0]?.anchor,
      {
        kind: DrawingAnchorKind.Cells,
        placement: DrawingPlacement.TwoCell,
        from: { row: 8, col: 0, dx: 0, dy: 0 },
        to: { row: 14, col: 4, dx: 0, dy: 0 },
      },
      {
        kind: DrawingAnchorKind.Cells,
        placement: DrawingPlacement.OneCell,
        from: { row: 2, col: 5, dx: 0, dy: 0 },
        to: { row: 6, col: 8, dx: 0, dy: 0 },
      },
      before[3]?.anchor,
      before[4]?.anchor,
    ]);

    expect(seriesTexts(chartOf(book.drawings[1])).map((entry) => entry.values)).toEqual([
      'Sales!$B$2:$B$6',
      'Sales!$D$2:$D$6',
    ]);

    expect(inserted.ok && book.apply.apply(inserted.inverse).ok).toBe(true);

    expect(book.drawings.map((drawing) => drawing.anchor)).toEqual(
      before.map((drawing) => drawing.anchor),
    );

    book.apply.apply({ kind: 'deleteLines', sheet: 'Sales', axis: 'rows', at: 0, count: 4 });

    expect(book.drawings.map((drawing) => drawing.anchor).slice(0, 3)).toEqual([
      {
        kind: DrawingAnchorKind.Cell,
        from: { row: 0, col: 3, dx: 1, dy: 2 },
        width: 100,
        height: 50,
      },
      {
        kind: DrawingAnchorKind.Cells,
        placement: DrawingPlacement.TwoCell,
        from: { row: 2, col: 0, dx: 0, dy: 0 },
        to: { row: 8, col: 4, dx: 0, dy: 0 },
      },
      {
        kind: DrawingAnchorKind.Cells,
        placement: DrawingPlacement.OneCell,
        from: { row: 0, col: 5, dx: 0, dy: 0 },
        to: { row: 4, col: 8, dx: 0, dy: 0 },
      },
    ]);
  });

  it('writes moved and resized anchors into the drawing part', async () => {
    const book = await drawingsOf();

    const picture: DrawingAnchor = {
      kind: DrawingAnchorKind.Cell,
      from: { row: 4, col: 6, dx: 3, dy: 5 },
      width: 80,
      height: 40,
    };

    const chart: DrawingAnchor = {
      kind: DrawingAnchorKind.Cells,
      placement: DrawingPlacement.TwoCell,
      from: { row: 20, col: 1, dx: 2, dy: 4 },
      to: { row: 30, col: 5, dx: 6, dy: 8 },
    };

    const point: DrawingAnchor = {
      kind: DrawingAnchorKind.Point,
      x: 40,
      y: 60,
      width: 120,
      height: 90,
    };

    book.place('xl/drawings/drawing1.xml#2', picture);
    book.place('xl/drawings/drawing1.xml#3', chart);
    book.place('xl/drawings/drawing1.xml#5', point);

    const saved = await book.saved();

    expect(saved.map((drawing) => drawing.anchor).slice(0, 4)).toEqual([
      picture,
      chart,
      book.drawings[2]?.anchor,
      point,
    ]);
  });

  it('moves an anchor kept in place by editAs absolute and keeps it on row insertion', async () => {
    const book = await drawingsOf();

    const moved: DrawingAnchor = {
      kind: DrawingAnchorKind.Cells,
      placement: DrawingPlacement.Absolute,
      from: { row: 2, col: 11, dx: 0, dy: 0 },
      to: { row: 6, col: 15, dx: 0, dy: 0 },
    };

    book.place('xl/drawings/drawing1.xml#6', moved);

    const saved = await book.saved();

    book.apply.apply({ kind: 'insertLines', sheet: 'Sales', axis: 'rows', at: 0, count: 1 });

    expect([saved[4]?.anchor, book.drawings[4]?.anchor]).toEqual([moved, moved]);
  });

  it('removes a drawing from the part and keeps editing the ones after it', async () => {
    const book = await drawingsOf();

    const point: DrawingAnchor = {
      kind: DrawingAnchorKind.Point,
      x: 10,
      y: 20,
      width: 30,
      height: 40,
    };

    book.remove('xl/drawings/drawing1.xml#4');
    book.place('xl/drawings/drawing1.xml#5', point);

    const saved = await book.saved();

    expect(saved.map((drawing) => [drawing.name, drawing.anchor.kind])).toEqual([
      ['Logo', DrawingAnchorKind.Cell],
      ['Sales chart', DrawingAnchorKind.Cells],
      ['Mixed', DrawingAnchorKind.Point],
      ['Waterfall', DrawingAnchorKind.Cells],
    ]);

    expect(saved[2]?.anchor).toEqual(point);
  });

  it('writes the order of the layers and keeps an object with a stand-in for old apps whole', async () => {
    const book = await drawingsOf();
    const [logo, chart, , , waterfall] = book.drawings;

    book.front(logo?.id ?? '');
    book.back(waterfall?.id ?? '');

    book.insert({
      id: 'new',
      name: 'Photo',
      alt: '',
      anchor: pictureAnchorAt(0, 0, { width: 10, height: 10 }),
      content: {
        kind: DrawingKind.Picture,
        media: 'new',
        type: 'image/png',
        bytes: PIXELS,
      },
    });

    book.front(chart?.id ?? '');

    const saved = await book.saved();

    expect(saved.map((drawing) => drawing.name)).toEqual([
      'Waterfall',
      'Note',
      'Mixed',
      'Logo',
      'Photo',
      'Sales chart',
    ]);

    expect(saved[0]).toMatchObject({ anchor: waterfall?.anchor, content: waterfall?.content });
  });

  it('leaves a chart of a new kind whole when the order changes', async () => {
    const waterfall =
      '<cx:chartSpace xmlns:cx="urn:cx"><cx:chart><cx:plotArea/></cx:chart></cx:chartSpace>';

    const book = await drawingsOf({ 'xl/charts/chartEx1.xml': waterfall });

    book.front('xl/drawings/drawing1.xml#2');

    expect(await book.part('xl/charts/chartEx1.xml')).toBe(waterfall);
  });

  it('returns a removed drawing to its place in the order when the removal is undone', async () => {
    const book = await drawingsOf();
    const names = book.drawings.map((drawing) => drawing.name);

    const removed = book.apply.apply({
      kind: StepKind.SetLayout,
      sheet: 'Sales',
      layout: removeDrawing(book.layout(), 'xl/drawings/drawing1.xml#2'),
    });

    expect(removed.ok && book.apply.apply(removed.inverse).ok).toBe(true);
    expect((await book.saved()).map((drawing) => drawing.name)).toEqual(names);
  });

  it('moves the stand-in for old apps together with its drawing and removes both', async () => {
    const book = await drawingsOf();

    const moved: DrawingAnchor = {
      kind: DrawingAnchorKind.Cells,
      placement: DrawingPlacement.Absolute,
      from: { row: 2, col: 11, dx: 0, dy: 0 },
      to: { row: 6, col: 15, dx: 0, dy: 0 },
    };

    book.place('xl/drawings/drawing1.xml#6', moved);

    const placed = await book.part('xl/drawings/drawing1.xml');

    book.remove('xl/drawings/drawing1.xml#6');

    const cleared = await book.part('xl/drawings/drawing1.xml');

    expect(placed.split(`<xdr:from>${mark(11, 2)}</xdr:from>`)).toHaveLength(3);

    expect([placed.includes('AlternateContent'), cleared.includes('AlternateContent')]).toEqual([
      true,
      false,
    ]);
  });

  it('keeps the prefix that only the requirement of an alternative names', async () => {
    const declared = DRAWING_PART.replace(
      '<mc:Choice Requires="cx1">',
      '<mc:Choice xmlns:cx1="urn:chartex" Requires="cx1">',
    );

    const book = await drawingsOf({ 'xl/drawings/drawing1.xml': declared });

    book.front('xl/drawings/drawing1.xml#2');

    expect(await book.part('xl/drawings/drawing1.xml')).toContain(
      '<mc:AlternateContent xmlns:mc="' + MARKUP + '" xmlns:cx1="urn:chartex"',
    );
  });

  it('numbers new shapes after the ones of the file and tells repeated numbers apart', async () => {
    const book = await drawingsOf({
      'xl/drawings/drawing1.xml': DRAWING_PART.replace('id="2"', 'id="1500"').replace(
        'id="4"',
        'id="3"',
      ),
    });

    const ids = book.drawings.map((drawing) => drawing.id);

    book.insert({
      id: 'new',
      name: 'Added',
      alt: 'Sales by item',
      anchor: chartAnchorAt(20, 2),
      content: { kind: DrawingKind.Chart, chart: chartOf(book.drawings[1]) },
    });

    const added = (await book.saved()).at(-1);

    expect(new Set(ids).size).toBe(ids.length);
    expect([added?.id, added?.alt]).toEqual(['xl/drawings/drawing1.xml#1501', 'Sales by item']);
  });

  it('adds a picture to an empty and to a damaged drawing part', async () => {
    const empty = `<xdr:wsDr xmlns:xdr="${SPREADSHEET_DRAWING}"/>`;
    const damaged = `<xdr:wsDr xmlns:xdr="${SPREADSHEET_DRAWING}"><xdr:oneCellAnchor></xdr:wsDr>`;

    expect(await withPhoto(empty)).toMatch(
      /^<xdr:wsDr [^>]+[^/]><xdr:oneCellAnchor .*Photo.*<\/xdr:wsDr>$/,
    );

    expect(await withPhoto(damaged)).toMatch(/[^/]><xdr:oneCellAnchor><xdr:oneCellAnchor .*Photo/);
  });

  it('leaves the part as it was while the order of the layers is its own', async () => {
    const book = await drawingsOf();
    const last = book.drawings.at(-1);
    const before = book.layout();

    book.front(last?.id ?? '');
    book.back(book.drawings[0]?.id ?? '');

    expect(book.layout()).toBe(before);
  });

  it('undoes a placement through the layout step and writes the original part', async () => {
    const book = await drawingsOf();
    const before = book.layout();

    const placed = book.apply.apply({
      kind: StepKind.SetLayout,
      sheet: 'Sales',
      layout: placeDrawing(before, 'xl/drawings/drawing1.xml#2', {
        kind: DrawingAnchorKind.Cell,
        from: { row: 9, col: 9, dx: 0, dy: 0 },
        width: 10,
        height: 10,
      }),
    });

    expect(placed.ok && book.apply.apply(placed.inverse).ok).toBe(true);

    expect([book.layout().drawings, (await book.saved())[0]?.anchor]).toEqual([
      before.drawings,
      before.drawings[0]?.anchor,
    ]);
  });

  it('renames sheets inside series formulas', async () => {
    const book = await drawingsOf();

    book.apply.apply({ kind: 'renameSheet', from: 'Sales', to: 'Revenue' });

    expect(seriesTexts(chartOf(book.drawings[1]))[0]).toEqual({
      name: 'Revenue!$B$1',
      categories: 'Revenue!$A$2:$A$4',
      values: 'Revenue!$B$2:$B$4',
    });
  });

  it('adds a new chart to the drawing part and keeps what was there', async () => {
    const book = await drawingsOf();
    const before = book.drawings.map((drawing) => drawing.name);
    const chart = chartOf(book.drawings[1]);

    book.insert({
      id: 'new-1',
      name: 'Added',
      alt: '',
      anchor: chartAnchorAt(20, 2),
      content: { kind: DrawingKind.Chart, chart },
    });

    const saved = await book.saved();

    expect(saved.map((drawing) => drawing.name)).toEqual([...before, 'Added']);

    expect([saved.at(-1)?.anchor, chartOf(saved.at(-1)).series.length]).toEqual([
      chartAnchorAt(20, 2),
      chart.series.length,
    ]);
  });

  it('writes an edited chart from the model', async () => {
    const book = await drawingsOf();
    const drawing = book.drawings[1];

    book.edit(drawing?.id ?? '', {
      ...chartOf(drawing),
      kind: SheetChartKind.Line,
      title: 'Edited',
      legend: false,
    });

    const saved = await book.saved();
    const chart = chartOf(saved[1]);

    expect([chart.kind, chart.title, chart.legend]).toEqual([SheetChartKind.Line, 'Edited', false]);
    expect(seriesTexts(chart)).toEqual(seriesTexts(chartOf(drawing)));
  });

  it('keeps an edited chart marked for rewriting when its references move', async () => {
    const book = await drawingsOf();
    const drawing = book.drawings[1];

    book.edit(drawing?.id ?? '', { ...chartOf(drawing), title: 'Edited' });
    book.apply.apply({ kind: 'insertLines', sheet: 'Sales', axis: 'rows', at: 0, count: 1 });

    expect(book.drawings[1]?.content).toMatchObject({
      rewrite: true,
      chart: { title: 'Edited' },
    });

    expect(seriesTexts(chartOf(book.drawings[1]))).not.toEqual(seriesTexts(chartOf(drawing)));
  });

  it('returns to the original chart part when the edit is undone', async () => {
    const book = await drawingsOf();
    const before = book.layout();
    const drawing = book.drawings[1];

    const edited = book.apply.apply({
      kind: StepKind.SetLayout,
      sheet: 'Sales',
      layout: changeChart(before, drawing?.id ?? '', { ...chartOf(drawing), title: 'Edited' }),
    });

    expect(edited.ok && book.apply.apply(edited.inverse).ok).toBe(true);

    expect(chartOf((await book.saved())[1]).title).toBe(chartOf(drawing).title);
  });

  it('adds a new picture to the drawing part next to its neighbours', async () => {
    const book = await drawingsOf();
    const bytes = new TextEncoder().encode('new picture');
    const anchor = pictureAnchorAt(30, 1, { width: 64, height: 48 });

    book.insert({
      id: 'new-1',
      name: 'Pasted',
      alt: '',
      anchor,
      content: { kind: DrawingKind.Picture, media: 'new-1', type: 'image/png', bytes },
    });

    const saved = await book.saved();
    const added = saved.at(-1);

    expect([added?.name, added?.anchor, added?.content]).toEqual([
      'Pasted',
      anchor,
      { kind: DrawingKind.Picture, media: 'xl/media/image2.png', type: 'image/png', bytes },
    ]);

    expect(saved[0]?.content).toMatchObject({ media: 'xl/media/image1.png' });
  });
});
