import { NuiButtonVariant, NuiTone } from '@numior/vue';

export interface ScaleRow {
  readonly name: string;
  readonly fills: readonly string[];
}

export interface ScaleScope {
  readonly name: string;
  readonly label: string;
  readonly theme: string;
}

export const SCALE_STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export const STATE_TONES: readonly NuiTone[] = Object.values(NuiTone);

export const STATE_VARIANTS: readonly NuiButtonVariant[] = Object.values(NuiButtonVariant);

export const SCALE_ROWS: readonly ScaleRow[] = [
  {
    name: 'primary',
    fills: [
      'bg-primary-1',
      'bg-primary-2',
      'bg-primary-3',
      'bg-primary-4',
      'bg-primary-5',
      'bg-primary-6',
      'bg-primary-7',
      'bg-primary-8',
      'bg-primary-9',
      'bg-primary-10',
      'bg-primary-11',
      'bg-primary-12',
    ],
  },
  {
    name: 'success',
    fills: [
      'bg-success-1',
      'bg-success-2',
      'bg-success-3',
      'bg-success-4',
      'bg-success-5',
      'bg-success-6',
      'bg-success-7',
      'bg-success-8',
      'bg-success-9',
      'bg-success-10',
      'bg-success-11',
      'bg-success-12',
    ],
  },
  {
    name: 'warning',
    fills: [
      'bg-warning-1',
      'bg-warning-2',
      'bg-warning-3',
      'bg-warning-4',
      'bg-warning-5',
      'bg-warning-6',
      'bg-warning-7',
      'bg-warning-8',
      'bg-warning-9',
      'bg-warning-10',
      'bg-warning-11',
      'bg-warning-12',
    ],
  },
  {
    name: 'error',
    fills: [
      'bg-error-1',
      'bg-error-2',
      'bg-error-3',
      'bg-error-4',
      'bg-error-5',
      'bg-error-6',
      'bg-error-7',
      'bg-error-8',
      'bg-error-9',
      'bg-error-10',
      'bg-error-11',
      'bg-error-12',
    ],
  },
  {
    name: 'info',
    fills: [
      'bg-info-1',
      'bg-info-2',
      'bg-info-3',
      'bg-info-4',
      'bg-info-5',
      'bg-info-6',
      'bg-info-7',
      'bg-info-8',
      'bg-info-9',
      'bg-info-10',
      'bg-info-11',
      'bg-info-12',
    ],
  },
  {
    name: 'gray',
    fills: [
      'bg-gray-1',
      'bg-gray-2',
      'bg-gray-3',
      'bg-gray-4',
      'bg-gray-5',
      'bg-gray-6',
      'bg-gray-7',
      'bg-gray-8',
      'bg-gray-9',
      'bg-gray-10',
      'bg-gray-11',
      'bg-gray-12',
    ],
  },
];

export const SCALE_SCOPES: readonly ScaleScope[] = [
  { name: 'page', label: 'Тема страницы', theme: '' },
  { name: 'light', label: 'Светлая область', theme: 'nui-theme--light' },
  { name: 'dark', label: 'Тёмная область', theme: 'nui-theme--dark' },
  { name: 'accent', label: 'Акцент emerald', theme: 'nui-theme--accent-emerald' },
  { name: 'own', label: 'Свой цвет на своём классе', theme: 'scale-own nui-theme--accent' },
];

export const STATE_SCOPES: readonly ScaleScope[] = [
  ...SCALE_SCOPES,
  { name: 'edge', label: 'Почти чёрный и почти белый цвет', theme: 'scale-edge' },
  {
    name: 'reverse',
    label: 'Белый в светлой схеме, почти чёрный в тёмной',
    theme: 'scale-reverse',
  },
];
