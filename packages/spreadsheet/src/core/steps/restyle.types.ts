import type { StyleColor } from '../decorations';

export type TextMark = (typeof TextMark)[keyof typeof TextMark];

export type HorizontalAlign = (typeof HorizontalAlign)[keyof typeof HorizontalAlign];

export interface MarkChange {
  readonly kind: typeof StyleChangeKind.Mark;
  readonly mark: TextMark;
  readonly on: boolean;
}

export interface ColorChange {
  readonly kind: typeof StyleChangeKind.Color;
  readonly color: StyleColor | undefined;
}

export interface FillChange {
  readonly kind: typeof StyleChangeKind.Fill;
  readonly color: StyleColor | undefined;
}

export interface AlignChange {
  readonly kind: typeof StyleChangeKind.Align;
  readonly align: HorizontalAlign | undefined;
}

export interface FormatChange {
  readonly kind: typeof StyleChangeKind.Format;
  readonly code: string;
}

export type DecorationChange = MarkChange | ColorChange | FillChange | AlignChange;

export type StyleChange = DecorationChange | FormatChange;

export interface CellLook {
  readonly bold: boolean;
  readonly italic: boolean;
  readonly underline: boolean;
  readonly strike: boolean;
  readonly color: StyleColor | undefined;
  readonly fill: StyleColor | undefined;
  readonly align: HorizontalAlign | undefined;
  readonly format: string;
}

export const TextMark = {
  Bold: 'bold',
  Italic: 'italic',
  Underline: 'underline',
  Strike: 'strike',
} as const;

export const HorizontalAlign = { Left: 'left', Center: 'center', Right: 'right' } as const;

export const StyleChangeKind = {
  Mark: 'mark',
  Color: 'color',
  Fill: 'fill',
  Align: 'align',
  Format: 'format',
} as const;
