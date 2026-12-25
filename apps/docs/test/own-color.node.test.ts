import { describe, expect, it } from 'vite-plus/test';
import { hexColorOf, labelContrastOf } from '../.vitepress/theme/own-color';

const WHITE = 'color(srgb 1 1 1)';
const BLACK = 'color(srgb 0 0 0)';
const GREY = 'color(srgb 0.533333 0.533333 0.533333)';

describe('own colour of the theme builder', () => {
  it('reads a hex code with or without the hash, long and short', () => {
    expect(hexColorOf('#E53935')).toBe('#e53935');
    expect(hexColorOf(' e53935 ')).toBe('#e53935');
    expect(hexColorOf('#0af')).toBe('#00aaff');
  });

  it('refuses anything else', () => {
    for (const text of ['', '#', 'red', '#e5393', '#e5393500', 'oklch(0.5 0.1 20)']) {
      expect(hexColorOf(text)).toBeUndefined();
    }
  });

  it('measures the label as WCAG and APCA do', () => {
    const black = labelContrastOf(BLACK, [WHITE]);
    const white = labelContrastOf(WHITE, [GREY]);

    expect(black?.wcag).toBeCloseTo(21, 5);
    expect(black?.apca).toBeCloseTo(106.04, 1);
    expect(white?.wcag).toBeCloseTo(3.54, 1);
    expect(white?.apca).toBeCloseTo(68.54, 1);
  });

  it('takes the weakest of the fills and nothing when any colour is not read', () => {
    const lowest = labelContrastOf(WHITE, [BLACK, GREY]);

    expect(lowest).toEqual(labelContrastOf(WHITE, [GREY]));
    expect(labelContrastOf('transparent', [GREY])).toBeUndefined();
    expect(labelContrastOf(WHITE, [GREY, 'transparent'])).toBeUndefined();
  });
});
