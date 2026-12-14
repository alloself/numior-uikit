import { formatNumber } from '@numior/primitives';
import { isBoolean, isDate, isNumber, isString, memoize, property } from 'lodash-es';
import { TableAggregateKind, type TableEngineColumn } from '../engine';
import {
  NuiTableColumnType,
  type NuiTableBooleanColumn,
  type NuiTableCellValue,
  type NuiTableColumn,
  type NuiTableColumnValue,
  type NuiTableDateColumn,
  type NuiTableNumberColumn,
  type NuiTableTextColumn,
} from './table.types';

export interface BooleanTexts {
  readonly yes: string;
  readonly no: string;
}

const isMoment = (value: unknown): value is Date | number => isDate(value) || isNumber(value);

const accessorOf = memoize((key: string) => property<unknown, unknown>(key));

const checked = <V>(field: unknown, accepts: (field: unknown) => field is V): V | null =>
  accepts(field) ? field : null;

const readField = <T, V>(
  value: NuiTableColumnValue<T, V>,
  row: T,
  accepts: (field: unknown) => field is V,
): V | null =>
  typeof value === 'function' ? (value(row) ?? null) : checked(accessorOf(value)(row), accepts);

const readerOf = <T, V>(
  value: NuiTableColumnValue<T, V>,
  accepts: (field: unknown) => field is V,
): ((row: T) => V | null | undefined) => {
  if (typeof value === 'function') {
    return value;
  }
  const read = accessorOf(value);

  return (row) => checked(read(row), accepts);
};

const dateFormats = new Map<string, Intl.DateTimeFormat>();

const dateFormatFor = (locale: string): Intl.DateTimeFormat => {
  const cached = dateFormats.get(locale);

  if (cached !== undefined) {
    return cached;
  }
  const created = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  dateFormats.set(locale, created);
  return created;
};

export const instantOf = (value: NuiTableCellValue): number => {
  if (value instanceof Date) {
    return value.getTime();
  }
  return typeof value === 'number' ? value : Number.NaN;
};

const dateOf = (value: NuiTableCellValue): Date | null => {
  if (!(value instanceof Date) && typeof value !== 'number') {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const textValue = <T>(
  column: NuiTableTextColumn<T>,
  value: NuiTableCellValue,
  row: T | undefined,
): string => {
  if (typeof value !== 'string') {
    return '';
  }
  return column.format === undefined ? value : column.format(value, row);
};

const numberValue = <T>(
  column: NuiTableNumberColumn<T>,
  value: NuiTableCellValue,
  row: T | undefined,
  locale: string,
): string => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '';
  }
  return column.format === undefined ? formatNumber(value, locale) : column.format(value, row);
};

const dateValue = <T>(
  column: NuiTableDateColumn<T>,
  value: NuiTableCellValue,
  row: T | undefined,
  locale: string,
): string => {
  const date = dateOf(value);

  if (date === null) {
    return '';
  }
  return column.format === undefined
    ? dateFormatFor(locale).format(date)
    : column.format(date, row);
};

const booleanValue = <T>(
  column: NuiTableBooleanColumn<T>,
  value: NuiTableCellValue,
  row: T | undefined,
  texts: BooleanTexts,
): string => {
  if (typeof value !== 'boolean') {
    return '';
  }
  if (column.format !== undefined) {
    return column.format(value, row);
  }
  return value ? texts.yes : texts.no;
};

export const valueTextOf = <T>(
  column: NuiTableColumn<T>,
  value: NuiTableCellValue,
  row: T | undefined,
  locale: string,
  texts: BooleanTexts,
): string => {
  switch (column.type) {
    case NuiTableColumnType.Text:
      return textValue(column, value, row);
    case NuiTableColumnType.Number:
      return numberValue(column, value, row, locale);
    case NuiTableColumnType.Date:
      return dateValue(column, value, row, locale);
    case NuiTableColumnType.Boolean:
      return booleanValue(column, value, row, texts);
  }
};

export const cellTextOf = <T>(
  column: NuiTableColumn<T>,
  row: T,
  locale: string,
  texts: BooleanTexts,
): string => valueTextOf(column, cellValueOf(column, row), row, locale, texts);

export const cellValueOf = <T>(column: NuiTableColumn<T>, row: T): NuiTableCellValue => {
  switch (column.type) {
    case NuiTableColumnType.Text:
      return readField(column.value, row, isString);
    case NuiTableColumnType.Number:
      return readField(column.value, row, isNumber);
    case NuiTableColumnType.Date:
      return readField(column.value, row, isMoment);
    case NuiTableColumnType.Boolean:
      return readField(column.value, row, isBoolean);
  }
};

export const cellValueFrom = (value: unknown): NuiTableCellValue =>
  typeof value === 'string' ||
  typeof value === 'number' ||
  typeof value === 'boolean' ||
  value instanceof Date
    ? value
    : null;

export const aggregateTextOf = <T>(
  column: NuiTableColumn<T>,
  value: unknown,
  locale: string,
  texts: BooleanTexts,
): string => {
  switch (typeof value) {
    case 'number':
      return column.aggregate === TableAggregateKind.Count ||
        column.type === NuiTableColumnType.Text ||
        column.type === NuiTableColumnType.Boolean
        ? formatNumber(value, locale)
        : valueTextOf(column, value, undefined, locale, texts);
    case 'string':
      return value;
    case 'boolean':
      return value ? texts.yes : texts.no;
    default:
      return '';
  }
};

export const engineColumnOf = <T>(column: NuiTableColumn<T>): TableEngineColumn<T> => {
  const shared = { key: column.key, aggregate: column.aggregate };

  switch (column.type) {
    case NuiTableColumnType.Text:
      return { ...shared, kind: 'string', value: readerOf(column.value, isString) };
    case NuiTableColumnType.Number:
      return { ...shared, kind: 'number', value: readerOf(column.value, isNumber) };
    case NuiTableColumnType.Date:
      return { ...shared, kind: 'date', value: readerOf(column.value, isMoment) };
    case NuiTableColumnType.Boolean:
      return { ...shared, kind: 'boolean', value: readerOf(column.value, isBoolean) };
  }
};
