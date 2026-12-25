import { CHAR_WIDTH } from './text-canvas';

export interface TextLines {
  readonly layouts: number;
  restore(): void;
}

export const LINE_HEIGHT = 16;

const GAUGE_TEXT = 'nui-table__gauge-text';

const linesOf = (element: HTMLElement): number => {
  const room = Number.parseFloat(element.style.inlineSize);

  return (element.textContent ?? '')
    .split('\n')
    .reduce((count, line) => count + Math.max(1, Math.ceil((line.length * CHAR_WIDTH) / room)), 0);
};

export const installTextLines = (): TextLines => {
  const before = Reflect.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
  const sheet = document.createElement('style');
  let layouts = 0;

  sheet.textContent = `.${GAUGE_TEXT} { line-height: ${String(LINE_HEIGHT)}px }`;
  document.head.append(sheet);

  Reflect.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get(this: HTMLElement) {
      if (!this.classList.contains(GAUGE_TEXT)) {
        return 0;
      }

      layouts += Number(this.previousElementSibling === null);
      return linesOf(this) * LINE_HEIGHT;
    },
  });

  return {
    get layouts() {
      return layouts;
    },
    restore: () => {
      sheet.remove();

      if (before === undefined) {
        Reflect.deleteProperty(HTMLElement.prototype, 'offsetHeight');
        return;
      }

      Reflect.defineProperty(HTMLElement.prototype, 'offsetHeight', before);
    },
  };
};
