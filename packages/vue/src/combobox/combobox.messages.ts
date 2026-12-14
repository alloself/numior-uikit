import type { NuiMessageCatalog } from '@numior/primitives';

export interface NuiComboboxMessages {
  readonly empty: string;
  readonly clear: string;
  readonly remove: string;
  readonly toggle: string;
  readonly count: (params: { readonly count: number }) => string;
}

export const comboboxMessages: NuiMessageCatalog<NuiComboboxMessages> = {
  namespace: 'combobox',
  en: {
    empty: 'No matches',
    clear: 'Clear',
    remove: 'Remove',
    toggle: 'Show options',
    count: ({ count }) => `${count} selected`,
  },
  ru: {
    empty: 'Ничего не найдено',
    clear: 'Очистить',
    remove: 'Убрать',
    toggle: 'Показать варианты',
    count: ({ count }) => `Выбрано: ${count}`,
  },
};
