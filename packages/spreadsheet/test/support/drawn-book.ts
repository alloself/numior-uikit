import {
  DrawingAnchorKind,
  DrawingKind,
  DrawingPlacement,
  EN_FORMULAS,
  SheetChartGaps,
  SheetChartKind,
  SheetChartStacking,
  createWorkbook,
  numberValue,
  parseFormula,
  textValue,
  type DrawingAnchor,
  type FormulaNode,
  type SheetDrawing,
  type Workbook,
} from '../../src/core';

const reference = (text: string): FormulaNode => {
  const parsed = parseFormula(text, EN_FORMULAS);

  if (!parsed.ok) {
    throw new Error(`${text} is not a reference`);
  }
  return parsed.ast;
};

export const CHART: SheetDrawing = {
  id: 'chart',
  name: 'Sales chart',
  alt: '',
  anchor: {
    kind: DrawingAnchorKind.Cells,
    placement: DrawingPlacement.TwoCell,
    from: { row: 5, col: 0, dx: 0, dy: 0 },
    to: { row: 10, col: 3, dx: 0, dy: 0 },
  },
  content: {
    kind: DrawingKind.Chart,
    chart: {
      kind: SheetChartKind.Column,
      title: 'Sales',
      legend: true,
      stacking: SheetChartStacking.None,
      gaps: SheetChartGaps.Break,
      hole: undefined,
      series: [
        {
          name: reference('Sales!$B$1'),
          categories: reference('Sales!$A$2:$A$4'),
          values: reference('Sales!$B$2:$B$4'),
        },
      ],
    },
  },
};

export const PICTURE: SheetDrawing = {
  id: 'picture',
  name: 'Logo',
  alt: 'Company logo',
  anchor: {
    kind: DrawingAnchorKind.Cell,
    from: { row: 1, col: 4, dx: 4, dy: 2 },
    width: 90,
    height: 30,
  },
  content: {
    kind: DrawingKind.Picture,
    media: 'xl/media/image1.png',
    type: 'image/png',
    bytes: new Uint8Array([137, 80, 78, 71]),
  },
};

export const TWO_SERIES: SheetDrawing = {
  ...CHART,
  content: {
    kind: DrawingKind.Chart,
    chart: {
      kind: SheetChartKind.Column,
      title: 'Sales',
      legend: true,
      stacking: SheetChartStacking.None,
      gaps: SheetChartGaps.Break,
      hole: undefined,
      series: [
        { name: 'One', categories: undefined, values: reference('Sales!$B$2:$B$4') },
        { name: 'Two', categories: undefined, values: reference('Sales!$B$2:$B$4') },
      ],
    },
  },
};

export const MIXED: SheetDrawing = {
  ...CHART,
  content: {
    kind: DrawingKind.Chart,
    part: 'xl/charts/chart1.xml',
    chart: {
      kind: SheetChartKind.Column,
      title: 'Sales and margin',
      legend: true,
      stacking: SheetChartStacking.None,
      gaps: SheetChartGaps.Break,
      hole: undefined,
      series: [
        { name: 'Sales', categories: undefined, values: reference('Sales!$B$2:$B$4') },
        {
          name: 'Margin',
          categories: undefined,
          values: reference('Sales!$B$2:$B$4'),
          mark: 'line',
          axis: 'secondary',
        },
      ],
    },
  },
};

export const SHAPE: SheetDrawing = {
  id: 'shape',
  name: 'Arrow',
  alt: '',
  anchor: { kind: DrawingAnchorKind.Point, x: 10, y: 10, width: 64, height: 40 },
  content: { kind: DrawingKind.Foreign, label: 'sp' },
};

export const anchorsOf = (book: Workbook): readonly DrawingAnchor[] =>
  (book.sheet('Sales')?.layout.drawings ?? []).map((drawing) => drawing.anchor);

export const drawnBook = (drawings: readonly SheetDrawing[]): Workbook => {
  const book = createWorkbook();
  const sales = book.addSheet('Sales');

  sales.cells.set(0, 0, textValue('Item'));
  sales.cells.set(0, 1, textValue('Amount'));

  ['Pen', 'Ink', 'Pad'].forEach((item, index) => {
    sales.cells.set(index + 1, 0, textValue(item));
    sales.cells.set(index + 1, 1, numberValue((index + 1) * 10));
  });

  sales.layout = { ...sales.layout, drawings };
  return book;
};
