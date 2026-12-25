import { cellIndex } from '../../core/address';
import type { Calculator } from '../../core/calc/calculator';
import type { Sheet, Workbook } from '../../core/workbook';
import { isIntact } from '../original-area';
import type { OriginalSheet } from '../read/read.types';
import { escapeAttribute } from '../xml/writer';
import type { XmlAttribute } from '../xml/xml.types';
import { nameInBook } from './refused-pivots';
import type { XlsxLoss } from './write.types';

export interface WhatIfTables {
  readonly losses: readonly XlsxLoss[];
  readonly on: (sheet: Sheet) => ReadonlyMap<number, string>;
}

const NONE: ReadonlyMap<number, string> = new Map();

const attributesText = (attributes: readonly XmlAttribute[]): string =>
  attributes.reduce(
    (text, { name, value }) =>
      name.uri === '' ? `${text} ${name.local}="${escapeAttribute(value)}"` : text,
    '',
  );

export const whatIfTables = (
  book: Workbook,
  calculator: Calculator,
  originals: readonly OriginalSheet[],
): WhatIfTables => {
  const kept = new Map<Sheet, ReadonlyMap<number, string>>();
  const losses: XlsxLoss[] = [];

  originals.forEach((original) => {
    const { key, whatIf } = original;
    const sheet = book.keyed(key);
    const name = nameInBook(book, original);

    if (whatIf.length === 0 || name === undefined) {
      return;
    }

    const whole =
      sheet === undefined ? [] : whatIf.filter((table) => isIntact(book, sheet, calculator, table));

    if (whole.length < whatIf.length) {
      losses.push({ sheet: name, reason: 'data-table' });
    }
    if (sheet === undefined) {
      return;
    }

    kept.set(
      sheet,
      new Map(
        whole.map(({ range, attributes }) => [
          cellIndex(range.top, range.left),
          attributesText(attributes),
        ]),
      ),
    );
  });

  return { losses, on: (sheet) => kept.get(sheet) ?? NONE };
};
