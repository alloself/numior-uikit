import type { NuiMessageCatalog } from '@numior/primitives';

export interface NuiCalendarMessages {
  readonly previous: string;
  readonly next: string;
  readonly previousYear: string;
  readonly nextYear: string;
  readonly previousYears: string;
  readonly nextYears: string;
  readonly month: string;
  readonly year: string;
  readonly today: string;
  readonly week: string;
}

export const calendarMessages: NuiMessageCatalog<NuiCalendarMessages> = {
  namespace: 'calendar',
  en: {
    previous: 'Previous month',
    next: 'Next month',
    previousYear: 'Previous year',
    nextYear: 'Next year',
    previousYears: 'Previous 12 years',
    nextYears: 'Next 12 years',
    month: 'Choose month',
    year: 'Choose year',
    today: 'Today',
    week: 'Week',
  },
  ru: {
    previous: 'Предыдущий месяц',
    next: 'Следующий месяц',
    previousYear: 'Предыдущий год',
    nextYear: 'Следующий год',
    previousYears: 'Предыдущие 12 лет',
    nextYears: 'Следующие 12 лет',
    month: 'Выбрать месяц',
    year: 'Выбрать год',
    today: 'Сегодня',
    week: 'Неделя',
  },
};
