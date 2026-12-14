import type { NuiMenuEntry } from '@numior/vue';
import type { ComputedRef, ShallowRef } from 'vue';
import type {
  BookLocale,
  CellLook,
  Sheet,
  StyleChange,
  TextMark,
  ThemePalette,
  Workbook,
} from '../../core';
import type { SheetEditing, SheetPopover, SheetSelection } from '../sheet.types';

export type NumberFormatChoice = (typeof NumberFormatChoice)[keyof typeof NumberFormatChoice];

export interface SheetCellFormatOptions {
  readonly book: () => Workbook;
  readonly sheet: () => Sheet | undefined;
  readonly locale: () => BookLocale;
  readonly selection: SheetSelection;
  readonly editing: Pick<SheetEditing, 'apply' | 'revision'>;
  readonly readonly: () => boolean;
  readonly announce: (text: string) => void;
  readonly open: () => void;
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
}

export interface SheetCellFormat {
  readonly look: ComputedRef<CellLook | undefined>;
  apply(change: StyleChange): boolean;
  toggle(mark: TextMark): boolean;
  tools(): readonly NuiMenuEntry[];
}

export interface CellFormatPopoverProps {
  readonly popover: SheetPopover;
  readonly format: SheetCellFormat;
  readonly theme: ThemePalette;
  readonly locale: BookLocale;
}

export interface CellFormatPanelProps {
  readonly look: CellLook;
  readonly theme: ThemePalette;
  readonly locale: BookLocale;
  readonly titleId: string;
}

export const NumberFormatChoice = {
  General: 'general',
  Number: 'number',
  Currency: 'currency',
  Percent: 'percent',
  Date: 'date',
  Time: 'time',
  Scientific: 'scientific',
  Text: 'text',
} as const;
