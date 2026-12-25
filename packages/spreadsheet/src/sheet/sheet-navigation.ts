import {
  parseCell,
  parseRange,
  placedRange,
  type CellRange,
  type PlacedRange,
  type Sheet,
  type Workbook,
} from '../core';

const onSheet = (placed: PlacedRange, sheet: Sheet): boolean =>
  placed.book === undefined &&
  (placed.sheet === undefined || placed.sheet.toLowerCase() === sheet.name.toLowerCase());

export const targetOf = (book: Workbook, sheet: Sheet, text: string): CellRange | undefined => {
  const name = text.trim();
  const bare = name.replaceAll('$', '');
  const range = bare.includes(':') || parseCell(bare) !== undefined ? parseRange(bare) : undefined;

  if (range !== undefined) {
    return range;
  }

  const defined = name === '' ? undefined : book.names.resolve(name, sheet);

  const placed = defined === undefined ? undefined : placedRange(defined.ast);

  return placed !== undefined && onSheet(placed, sheet) ? placed.range : undefined;
};
