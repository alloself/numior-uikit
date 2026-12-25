import { civilOf, mondayIndex, type CivilDate } from '../calc/serials';
import {
  DateSystem,
  DateUnit,
  FormatTokenKind,
  type FormatToken,
  type NumberLocale,
} from './format.types';
import { dateOffset } from './number-locale';
import { createOutput, pushFill, pushText, type Output } from './output';

type DateToken = Extract<FormatToken, { kind: typeof FormatTokenKind.Date }>;

export interface DateReading {
  readonly dates: DateSystem | undefined;
  readonly negative: boolean;
}

interface Moment {
  readonly date: CivilDate;
  readonly weekday: number;
  readonly days: number;
  readonly seconds: number;
  readonly ticks: number;
  readonly precision: number;
}

const DAY_SECONDS = 86_400;

const LAST_SERIAL = 2_958_466;

const two = (value: number): string => String(value).padStart(2, '0');

const precisionOf = (tokens: readonly FormatToken[]): number =>
  tokens.reduce(
    (widest, token) =>
      token.kind === FormatTokenKind.Date && token.unit === DateUnit.Subsecond
        ? Math.max(widest, Math.min(token.width, 3))
        : widest,
    0,
  );

const momentOf = (serial: number, precision: number, offset: number): Moment | undefined => {
  const scale = 10 ** precision;
  const total = Math.round(serial * DAY_SECONDS * scale);
  const days = Math.floor(total / (DAY_SECONDS * scale));

  if (serial < 0 || days + offset >= LAST_SERIAL) {
    return undefined;
  }

  const within = total - days * DAY_SECONDS * scale;

  return {
    date: civilOf(days + offset),
    weekday: (mondayIndex(days + offset) + 1) % 7,
    days,
    seconds: Math.floor(within / scale),
    ticks: within % scale,
    precision,
  };
};

const isStart = ({ days, seconds, ticks }: Moment): boolean =>
  days === 0 && seconds === 0 && ticks === 0;

const monthText = (width: number, month: number, locale: NumberLocale): string => {
  const index = month - 1;

  switch (width) {
    case 1:
      return String(month);
    case 2:
      return two(month);
    case 3:
      return locale.monthsShort[index] ?? '';
    case 5:
      return (locale.months[index] ?? '').charAt(0);
    default:
      return locale.months[index] ?? '';
  }
};

const dayText = (width: number, moment: Moment, locale: NumberLocale): string => {
  switch (width) {
    case 1:
      return String(moment.date.day);
    case 2:
      return two(moment.date.day);
    case 3:
      return locale.daysShort[moment.weekday] ?? '';
    default:
      return locale.days[moment.weekday] ?? '';
  }
};

const hourOf = (moment: Moment, twelve: boolean): number => {
  const hour = Math.floor(moment.seconds / 3600);

  return twelve ? ((hour + 11) % 12) + 1 : hour;
};

const ampmText = (code: string, moment: Moment, locale: NumberLocale): string => {
  const morning = moment.seconds < 12 * 3600;

  if (code.length === 3) {
    return morning ? code.charAt(0) : code.charAt(2);
  }

  const text = morning ? locale.am : locale.pm;

  return code === code.toLowerCase() ? text.toLowerCase() : text;
};

const sized = (value: number, width: number): string => String(value).padStart(width, '0');

const elapsedText = (unit: DateUnit, width: number, moment: Moment): string => {
  const seconds = moment.days * DAY_SECONDS + moment.seconds;

  switch (unit) {
    case DateUnit.Hours:
      return sized(Math.floor(seconds / 3600), width);
    case DateUnit.Minutes:
      return sized(Math.floor(seconds / 60), width);
    default:
      return sized(seconds, width);
  }
};

const clockText = (
  token: DateToken,
  moment: Moment,
  twelve: boolean,
  locale: NumberLocale,
): string => {
  switch (token.unit) {
    case DateUnit.Hour:
      return sized(hourOf(moment, twelve), Math.min(token.width, 2));
    case DateUnit.Minute:
      return sized(Math.floor((moment.seconds % 3600) / 60), Math.min(token.width, 2));
    case DateUnit.Second:
      return sized(moment.seconds % 60, Math.min(token.width, 2));
    case DateUnit.Subsecond:
      return (
        locale.decimal +
        sized(moment.ticks, moment.precision).slice(0, token.width).padEnd(token.width, '0')
      );
    case DateUnit.Ampm:
      return ampmText(token.code, moment, locale);
    default:
      return elapsedText(token.unit, token.width, moment);
  }
};

const dateText = (token: DateToken, moment: Moment, locale: NumberLocale): string | undefined => {
  switch (token.unit) {
    case DateUnit.Year:
      return token.width <= 2 ? two(moment.date.year % 100) : String(moment.date.year);
    case DateUnit.Month:
      return monthText(token.width > 5 ? 4 : token.width, moment.date.month, locale);
    case DateUnit.Day:
      return dayText(token.width, moment, locale);
    default:
      return undefined;
  }
};

export const formatDateSection = (
  tokens: readonly FormatToken[],
  serial: number,
  locale: NumberLocale,
  { dates, negative }: DateReading,
): Output | undefined => {
  const signed = dates === DateSystem.From1904;

  const moment = momentOf(
    signed ? Math.abs(serial) : serial,
    precisionOf(tokens),
    dateOffset(dates),
  );

  if (moment === undefined) {
    return undefined;
  }

  const output = createOutput();

  if (signed && negative && !isStart(moment)) {
    pushText(output, '-');
  }

  const twelve = tokens.some(
    (token) => token.kind === FormatTokenKind.Date && token.unit === DateUnit.Ampm,
  );

  tokens.forEach((token) => {
    if (token.kind === FormatTokenKind.Date) {
      pushText(output, dateText(token, moment, locale) ?? clockText(token, moment, twelve, locale));
    } else if (token.kind === FormatTokenKind.Fill) {
      pushFill(output, token.char);
    } else if (token.kind === FormatTokenKind.Literal) {
      pushText(output, token.text);
    }
  });

  return output;
};
