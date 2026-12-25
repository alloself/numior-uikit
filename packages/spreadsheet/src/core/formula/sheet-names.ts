import { compact } from 'lodash-es';
import { FormulaChar, type SheetPlace, type SheetSpan, type SpanPlace } from './formula.types';

type NamedPlace = SpanPlace | { readonly sheet: string };

const PLAIN_SHEET = /^[\p{L}_][\p{L}\p{N}_.]*$/u;

const LOOKS_LIKE_REFERENCE = /^(?:[A-Za-z]{1,3}\d+|R\d*C\d*|TRUE|FALSE)$/iu;

export const sameName = (left: string, right: string): boolean =>
  left.toLowerCase() === right.toLowerCase();

export const plainWord = (name: string): boolean => PLAIN_SHEET.test(name);

export const plainSheet = (name: string): boolean =>
  PLAIN_SHEET.test(name) && !LOOKS_LIKE_REFERENCE.test(name);

export const isSpanPlace = (place: SheetPlace | SpanPlace): place is SpanPlace =>
  typeof place.sheet === 'object';

const placeOf = (first: string, last: string): NamedPlace =>
  sameName(first, last) ? { sheet: first } : { sheet: { first, last } };

export const sheetsNamed = (text: string): string | SheetSpan | undefined => {
  const [first = '', last, ...rest] = text.split(FormulaChar.Colon);

  if (last === undefined) {
    return first;
  }
  return first === '' || last === '' || rest.length > 0 ? undefined : placeOf(first, last).sheet;
};

export const sheetsText = (sheets: string | SheetSpan): string =>
  typeof sheets === 'string' ? sheets : `${sheets.first}${FormulaChar.Colon}${sheets.last}`;

export const plainSheets = (sheets: string | SheetSpan): boolean =>
  typeof sheets === 'string'
    ? plainSheet(sheets)
    : plainSheet(sheets.first) && plainSheet(sheets.last);

const keptWithin = (
  { first, last }: SheetSpan,
  map: (name: string) => string | undefined,
  order: readonly string[],
): NamedPlace | undefined => {
  const from = order.indexOf(first);
  const to = order.indexOf(last);

  if (from < 0 || to < 0) {
    return undefined;
  }

  const kept = compact(order.slice(Math.min(from, to), Math.max(from, to) + 1).map(map));
  const start = from > to ? kept.at(-1) : kept[0];
  const end = from > to ? kept[0] : kept.at(-1);

  return start === undefined || end === undefined ? undefined : placeOf(start, end);
};

export const mapSpan = (
  span: SheetSpan,
  map: (name: string) => string | undefined,
  order: readonly string[] = [],
): NamedPlace | undefined => {
  const first = map(span.first);
  const last = map(span.last);

  if (first === undefined || last === undefined) {
    return keptWithin(span, map, order);
  }
  return first === span.first && last === span.last ? { sheet: span } : placeOf(first, last);
};

export const placeWithout = (
  { first, last }: SheetSpan,
  lost: string,
  order: readonly string[],
): NamedPlace | undefined => {
  const from = order.findIndex((name) => sameName(name, first));
  const to = order.findIndex((name) => sameName(name, last));
  const inward = Math.sign(to - from);

  if (from < 0 || to < 0) {
    return undefined;
  }
  return sameName(first, lost)
    ? placeOf(order[from + inward] ?? last, last)
    : placeOf(first, order[to - inward] ?? first);
};
