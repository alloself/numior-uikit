import { dateOffset } from '../../core/format/number-locale';
import type { DateSystem } from '../../core/format/format.types';
import { daysInMonth, serialOfDate, timeSerial } from '../../core/calc/serials';

const DATE = /^(\d{4})-(\d\d)-(\d\d)(?:T(.+))?$/u;

const TIME = /^T?(\d\d):(\d\d)(?::(\d\d(?:\.\d+)?))?(?:Z|[+-]\d\d:\d\d)?$/u;

const DAY_ZERO = /^1899-12-3[01]$/u;

const timeOf = (text: string): number | undefined => {
  const [, hours, minutes, seconds = '0'] = TIME.exec(text) ?? [];

  return hours === undefined
    ? undefined
    : timeSerial(Number(hours), Number(minutes), Number(seconds));
};

const dayOf = (year: number, month: number, day: number): number | undefined =>
  year >= 1900 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month)
    ? serialOfDate(year, month, day)
    : undefined;

export const isoSerial = (text: string, dates: DateSystem): number | undefined => {
  const [, year, month, day, clock] = DATE.exec(text) ?? [];

  if (year === undefined) {
    return timeOf(text);
  }

  const time = clock === undefined ? 0 : timeOf(clock);

  if (DAY_ZERO.test(text.slice(0, 10))) {
    return time;
  }

  const date = dayOf(Number(year), Number(month), Number(day));

  return date === undefined || time === undefined ? undefined : date + time - dateOffset(dates);
};
