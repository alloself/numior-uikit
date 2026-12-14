import type { NuiMessageCatalog } from '@numior/primitives';
import { HorizontalAlign, TextMark } from '../../core';
import { NumberFormatChoice } from './cell-format.types';

export interface NuiSpreadsheetCellFormatMessages {
  readonly title: string;
  readonly openFormat: string;
  readonly close: string;
  readonly fontStyle: string;
  readonly mark: (params: { readonly mark: TextMark }) => string;
  readonly markApplied: (params: { readonly mark: TextMark; readonly on: boolean }) => string;
  readonly textColor: string;
  readonly fill: string;
  readonly alignment: string;
  readonly align: (params: { readonly align: HorizontalAlign }) => string;
  readonly numberFormat: string;
  readonly formatChoice: (params: { readonly choice: NumberFormatChoice }) => string;
  readonly customFormat: (params: { readonly code: string }) => string;
}

const EN_MARKS: Readonly<Record<TextMark, string>> = {
  [TextMark.Bold]: 'Bold',
  [TextMark.Italic]: 'Italic',
  [TextMark.Underline]: 'Underline',
  [TextMark.Strike]: 'Strikethrough',
};

const RU_MARKS: Readonly<Record<TextMark, string>> = {
  [TextMark.Bold]: 'Полужирный',
  [TextMark.Italic]: 'Курсив',
  [TextMark.Underline]: 'Подчёркивание',
  [TextMark.Strike]: 'Зачёркивание',
};

const RU_MARKS_ON: Readonly<Record<TextMark, string>> = {
  [TextMark.Bold]: 'Полужирный включён',
  [TextMark.Italic]: 'Курсив включён',
  [TextMark.Underline]: 'Подчёркивание включено',
  [TextMark.Strike]: 'Зачёркивание включено',
};

const RU_MARKS_OFF: Readonly<Record<TextMark, string>> = {
  [TextMark.Bold]: 'Полужирный выключен',
  [TextMark.Italic]: 'Курсив выключен',
  [TextMark.Underline]: 'Подчёркивание выключено',
  [TextMark.Strike]: 'Зачёркивание выключено',
};

const EN_ALIGNS: Readonly<Record<HorizontalAlign, string>> = {
  [HorizontalAlign.Left]: 'Align left',
  [HorizontalAlign.Center]: 'Center',
  [HorizontalAlign.Right]: 'Align right',
};

const RU_ALIGNS: Readonly<Record<HorizontalAlign, string>> = {
  [HorizontalAlign.Left]: 'По левому краю',
  [HorizontalAlign.Center]: 'По центру',
  [HorizontalAlign.Right]: 'По правому краю',
};

const EN_CHOICES: Readonly<Record<NumberFormatChoice, string>> = {
  [NumberFormatChoice.General]: 'General',
  [NumberFormatChoice.Number]: 'Number',
  [NumberFormatChoice.Currency]: 'Currency',
  [NumberFormatChoice.Percent]: 'Percentage',
  [NumberFormatChoice.Date]: 'Date',
  [NumberFormatChoice.Time]: 'Time',
  [NumberFormatChoice.Scientific]: 'Scientific',
  [NumberFormatChoice.Text]: 'Text',
};

const RU_CHOICES: Readonly<Record<NumberFormatChoice, string>> = {
  [NumberFormatChoice.General]: 'Общий',
  [NumberFormatChoice.Number]: 'Числовой',
  [NumberFormatChoice.Currency]: 'Денежный',
  [NumberFormatChoice.Percent]: 'Процентный',
  [NumberFormatChoice.Date]: 'Дата',
  [NumberFormatChoice.Time]: 'Время',
  [NumberFormatChoice.Scientific]: 'Экспоненциальный',
  [NumberFormatChoice.Text]: 'Текстовый',
};

export const spreadsheetCellFormatMessages: NuiMessageCatalog<NuiSpreadsheetCellFormatMessages> = {
  namespace: 'spreadsheetCellFormat',
  en: {
    title: 'Format cells',
    openFormat: 'Format cells…',
    close: 'Close',
    fontStyle: 'Font style',
    mark: ({ mark }) => EN_MARKS[mark],
    markApplied: ({ mark, on }) => `${EN_MARKS[mark]} ${on ? 'on' : 'off'}`,
    textColor: 'Text color',
    fill: 'Fill',
    alignment: 'Alignment',
    align: ({ align }) => EN_ALIGNS[align],
    numberFormat: 'Number format',
    formatChoice: ({ choice }) => EN_CHOICES[choice],
    customFormat: ({ code }) => `Custom: ${code}`,
  },
  ru: {
    title: 'Формат ячеек',
    openFormat: 'Формат ячеек…',
    close: 'Закрыть',
    fontStyle: 'Начертание',
    mark: ({ mark }) => RU_MARKS[mark],
    markApplied: ({ mark, on }) => (on ? RU_MARKS_ON[mark] : RU_MARKS_OFF[mark]),
    textColor: 'Цвет текста',
    fill: 'Заливка',
    alignment: 'Выравнивание',
    align: ({ align }) => RU_ALIGNS[align],
    numberFormat: 'Формат числа',
    formatChoice: ({ choice }) => RU_CHOICES[choice],
    customFormat: ({ code }) => `Особый: ${code}`,
  },
};
