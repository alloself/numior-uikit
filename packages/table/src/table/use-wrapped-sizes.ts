import type { ShallowRef } from 'vue';
import { NuiTableAlign, type NuiTableWrappedSize, type NuiTableWrappedText } from './table.types';
import type { TextMeasure } from './use-text-measure';

export type WrappedSizes = (
  texts: readonly NuiTableWrappedText[],
) => readonly NuiTableWrappedSize[] | undefined;

interface TextBox {
  readonly element: HTMLElement;
  readonly font: string;
}

const BODY = '.nui-table__body';

const GAUGE = 'nui-table__gauge';

const GAUGE_TEXT = 'nui-table__gauge-text';

const FONT = ['font-style', 'font-weight', 'font-size'];

const boxOf = ({ text, style }: NuiTableWrappedText, room: number): TextBox => {
  const element = document.createElement('div');
  const own = style?.style;

  element.className = GAUGE_TEXT;
  element.classList.toggle(`${GAUGE_TEXT}--align-end`, style?.align === NuiTableAlign.End);
  element.textContent = text;
  element.style.inlineSize = `${String(room)}px`;

  FONT.forEach((name) => {
    element.style.setProperty(name, own?.[name] ?? '');
  });

  return { element, font: own?.['font-size'] ?? '' };
};

const createLineHeights = (): ((box: TextBox) => number) => {
  const known = new Map<string, number>();

  return ({ element, font }) => {
    const height = known.get(font) ?? Number.parseFloat(getComputedStyle(element).lineHeight);

    known.set(font, height);
    return height;
  };
};

const sizesOf = (boxes: readonly TextBox[]): readonly NuiTableWrappedSize[] | undefined => {
  const heightOf = createLineHeights();

  const sizes = boxes.map((box): NuiTableWrappedSize => {
    const line = heightOf(box);
    const height = Math.max(line, box.element.offsetHeight);

    return { lines: Math.round(height / line), height };
  });

  return sizes.every(({ lines }) => Number.isFinite(lines)) ? sizes : undefined;
};

export const useWrappedSizes =
  (
    root: Readonly<ShallowRef<HTMLElement | null>>,
    measure: Pick<TextMeasure, 'roomIn'>,
  ): WrappedSizes =>
  (texts) => {
    const body = root.value?.querySelector(BODY) ?? undefined;
    const gauge = document.createElement('div');
    const boxes: TextBox[] = [];

    for (const text of texts) {
      const room = measure.roomIn(text.width, text.style?.style, text.style?.icon !== undefined);

      if (body === undefined || room === undefined) {
        return undefined;
      }

      const box = boxOf(text, room);

      boxes.push(box);
      gauge.append(box.element);
    }

    gauge.className = GAUGE;
    body?.append(gauge);

    const sizes = sizesOf(boxes);

    gauge.remove();
    return sizes;
  };
