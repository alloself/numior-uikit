import {
  DrawingKind,
  EN_LOCALE,
  createCalculator,
  createWorkbook,
  insertDrawing,
  numberValue,
  pictureAnchorAt,
  textValue,
  type DrawingSize,
} from '../../../packages/spreadsheet/src/core';
import { readZip, writeWorkbook, writeZip } from '../../../packages/spreadsheet/src/xlsx';

export interface XlsxFile {
  readonly name: string;
  readonly mimeType: string;
  readonly buffer: Buffer;
}

export interface PictureBook {
  readonly row: number;
  readonly col: number;
  readonly size: DrawingSize;
  readonly frozen?: { readonly rows: number; readonly cols: number } | undefined;
  readonly rtl?: boolean | undefined;
}

const DOT_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const FIRST_SHEET = 'xl/worksheets/sheet1.xml';

const RIGHT_TO_LEFT_VIEW =
  '<sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews>';

const AFTER_SHEET_VIEWS = /<(?:sheetFormatPr|cols|sheetData)\b/u;

const fileOf = async (
  name: string,
  book: ReturnType<typeof createWorkbook>,
  calculator: ReturnType<typeof createCalculator>,
): Promise<XlsxFile> => {
  const written = await writeWorkbook(book, calculator);

  if (!written.ok) {
    throw new Error(`the ${name} book was not written`);
  }
  return {
    name,
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from(written.bytes),
  };
};

export const ordersXlsx = async (): Promise<XlsxFile> => {
  const book = createWorkbook();
  const orders = book.addSheet('Orders');

  orders.cells.set(0, 0, textValue('Order'));
  orders.cells.set(0, 1, textValue('Total'));
  orders.cells.set(1, 0, textValue('A-17'));
  orders.cells.set(1, 1, numberValue(1250.5));
  orders.formats.set(1, 1, book.formats.id('#,##0.00'));

  return fileOf('orders.xlsx', book, createCalculator(book, { locale: EN_LOCALE }));
};

export const wrappedXlsx = async (): Promise<XlsxFile> => {
  const book = createWorkbook();
  const notes = book.addSheet('Notes');
  const wrapped = book.decorations.id({ alignment: { wrap: true } });
  const large = book.decorations.id({ font: { size: 28 } });

  notes.cells.set(0, 0, textValue('Note'));
  notes.cells.set(1, 0, textValue('The order waits for the second truck'));
  notes.decorations.set(1, 0, wrapped);
  notes.cells.set(2, 0, textValue('Large'));
  notes.decorations.set(2, 0, large);

  return fileOf('notes.xlsx', book, createCalculator(book, { locale: EN_LOCALE }));
};

const withRightToLeftSheet = async (file: XlsxFile): Promise<XlsxFile> => {
  const read = readZip(new Uint8Array(file.buffer));

  if (!read.ok) {
    throw new Error(`the ${file.name} book is not a zip: ${read.reason}`);
  }

  const { archive } = read;
  const encoder = new TextEncoder();

  const entries = await Promise.all(
    archive.names.map(async (name) => ({
      name,
      data:
        name === FIRST_SHEET
          ? encoder.encode(
              (await archive.text(name)).replace(AFTER_SHEET_VIEWS, `${RIGHT_TO_LEFT_VIEW}$&`),
            )
          : await archive.bytes(name),
    })),
  );

  return { ...file, buffer: Buffer.from(await writeZip(entries)) };
};

export const rightToLeftXlsx = async (): Promise<XlsxFile> => {
  const book = createWorkbook();
  const months = book.addSheet('Months');

  months.cells.set(0, 0, textValue('Month'));
  months.cells.set(0, 1, textValue('Total'));

  for (let row = 1; row <= 6; row += 1) {
    months.cells.set(row, 0, textValue(`M${String(row)}`));
    months.cells.set(row, 1, numberValue(row * 10));
  }

  return withRightToLeftSheet(
    await fileOf('months.xlsx', book, createCalculator(book, { locale: EN_LOCALE })),
  );
};

export const pictureXlsx = async (picture: PictureBook): Promise<XlsxFile> => {
  const { row, col, size, frozen = { rows: 0, cols: 0 }, rtl = false } = picture;
  const book = createWorkbook();
  const stock = book.addSheet('Stock');

  for (let line = 0; line < 8; line += 1) {
    stock.cells.set(line, 0, textValue(`S${String(line)}`));
    stock.cells.set(line, 1, numberValue(line * 5));
  }

  stock.layout = insertDrawing(
    {
      ...stock.layout,
      view: { ...stock.layout.view, frozenRows: frozen.rows, frozenCols: frozen.cols },
    },
    {
      id: 'picture',
      name: 'Picture',
      alt: 'Label',
      anchor: pictureAnchorAt(row, col, size),
      content: {
        kind: DrawingKind.Picture,
        media: 'picture',
        type: 'image/png',
        bytes: new Uint8Array(Buffer.from(DOT_PNG, 'base64')),
      },
    },
  );

  const file = await fileOf('stock.xlsx', book, createCalculator(book, { locale: EN_LOCALE }));

  return rtl ? withRightToLeftSheet(file) : file;
};

export const pricesXlsx = async (): Promise<XlsxFile> => {
  const book = createWorkbook();
  const calculator = createCalculator(book, { locale: EN_LOCALE });
  const prices = book.addSheet('Prices');

  prices.cells.set(0, 0, textValue('Price'));
  prices.cells.set(0, 1, textValue('Twice'));
  prices.cells.set(1, 0, numberValue(21));
  calculator.setFormula(prices, 1, 1, '=A2*2');
  calculator.recalculate({ budgetMs: Number.POSITIVE_INFINITY });

  return fileOf('prices.xlsx', book, calculator);
};
