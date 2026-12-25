import type { NuiMessageCatalog } from '@numior/primitives';

export interface NuiChartMessages {
  readonly legend: string;
  readonly category: string;
  readonly series: string;
  readonly size: string;
  readonly empty: string;
}

export const chartMessages: NuiMessageCatalog<NuiChartMessages> = {
  namespace: 'chart',
  en: {
    legend: 'Legend',
    category: 'Category',
    series: 'Series',
    size: 'Size',
    empty: 'No data to show',
  },
  ru: {
    legend: 'Легенда',
    category: 'Категория',
    series: 'Серия',
    size: 'Размер',
    empty: 'Нет данных для графика',
  },
};
