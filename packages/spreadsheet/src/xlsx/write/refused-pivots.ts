import type { Calculator } from '../../core/calc/calculator';
import type { Workbook } from '../../core/workbook';
import { isIntact } from '../original-area';
import type { OriginalSheet } from '../read/read.types';
import { addressesMoved } from './unread-formulas';
import type { XlsxLoss } from './write.types';

const holdersOf = (originals: readonly OriginalSheet[]): readonly OriginalSheet[] =>
  originals.filter(({ refusedPivots }) => refusedPivots.length > 0);

const edited = (
  book: Workbook,
  calculator: Calculator,
  { key, refusedPivots }: OriginalSheet,
): boolean => {
  const sheet = book.keyed(key);

  return (
    sheet !== undefined &&
    refusedPivots.some(
      (areas) =>
        areas.length === 0 || areas.some((area) => !isIntact(book, sheet, calculator, area)),
    )
  );
};

export const nameInBook = (book: Workbook, { key, name }: OriginalSheet): string | undefined =>
  book.keyed(key)?.name ?? (book.addresses.replaced ? name : undefined);

export const pivotsStranded = (
  book: Workbook,
  calculator: Calculator,
  originals: readonly OriginalSheet[],
): boolean => {
  const holders = holdersOf(originals);

  return (
    holders.length > 0 &&
    (addressesMoved(book, originals) ||
      holders.some((original) => edited(book, calculator, original)))
  );
};

export const refusedPivotLosses = (
  book: Workbook,
  originals: readonly OriginalSheet[],
): XlsxLoss[] =>
  holdersOf(originals).reduce<XlsxLoss[]>((losses, original) => {
    const sheet = nameInBook(book, original);

    if (sheet !== undefined) {
      losses.push({ sheet, reason: 'refused-pivot' });
    }

    return losses;
  }, []);
