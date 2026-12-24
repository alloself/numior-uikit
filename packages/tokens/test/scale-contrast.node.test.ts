import { describe, expect, it } from 'vite-plus/test';
import { SCALE_MODEL } from '../scale/model.ts';
import { hexToOklab } from '../scale/oklab.ts';
import { ScaleContrast } from './drivers/scale-contrast.ts';
import { ROUNDED_MIX_DIGITS } from './support/css-colour.ts';
import { fromOklch } from './support/gamut.ts';
import { apcaContrast, wcagRatio } from './support/text-contrast.ts';
import type { TextContrast } from './support/text-contrast.ts';

const ENOUGH: TextContrast = { ratio: 4.5, contrast: 60 };
const NOTHING: TextContrast = { ratio: 0, contrast: 0 };
const SPARE_LIGHTNESS = 0.02;
const SAME_COLOUR = 1e-9;
const PALE = fromOklch(0.95, 0.02, 250);
const DEEP = fromOklch(0.3, 0.02, 250);
const BLACK = fromOklch(0, 0, 0);
const WHITE = fromOklch(1, 0, 0);
const MAGENTA = hexToOklab('#ff00ff');
const HARD_FOR_ROUNDING = ['#5a6a6c', '#4e6959'].map(hexToOklab);

const APCA_SAMPLES = [
  { text: '#888888', back: '#ffffff', contrast: 63.056 },
  { text: '#ffffff', back: '#888888', contrast: 68.541 },
  { text: '#000000', back: '#aaaaaa', contrast: 58.146 },
  { text: '#aaaaaa', back: '#000000', contrast: 56.241 },
  { text: '#112233', back: '#ddeeff', contrast: 91.668 },
  { text: '#ddeeff', back: '#112233', contrast: 93.068 },
];

const missingOf = ({ ratio, contrast }: TextContrast): TextContrast => ({
  ratio: Math.max(ENOUGH.ratio - ratio, 0),
  contrast: Math.max(ENOUGH.contrast - contrast, 0),
});

describe('contrast of the text steps', () => {
  it('measures contrast as WCAG 2 and APCA do', () => {
    expect(wcagRatio(BLACK, WHITE)).toBeCloseTo(21, 5);

    for (const { text, back, contrast } of APCA_SAMPLES) {
      expect(apcaContrast(hexToOklab(text), hexToOklab(back))).toBeCloseTo(contrast, 2);
    }
  });

  it('keeps step eleven readable on steps one to five for every base colour of the gamut', () => {
    const contrast = new ScaleContrast(SCALE_MODEL);

    expect(missingOf(contrast.text('light'))).toEqual(NOTHING);
    expect(missingOf(contrast.text('dark'))).toEqual(NOTHING);
  });

  it('keeps it readable in an engine that rounds the alpha of a mix', () => {
    const contrast = new ScaleContrast(SCALE_MODEL, ROUNDED_MIX_DIGITS);

    expect(missingOf(contrast.text('light'))).toEqual(NOTHING);
    expect(missingOf(contrast.text('dark'))).toEqual(NOTHING);
    expect(missingOf(contrast.lowestTextOf('light', HARD_FOR_ROUNDING))).toEqual(NOTHING);
  });

  it('keeps step twelve readable on the same steps without a rule of its own', () => {
    const contrast = new ScaleContrast(SCALE_MODEL);

    expect(missingOf(contrast.strongText('light'))).toEqual(NOTHING);
    expect(missingOf(contrast.strongText('dark'))).toEqual(NOTHING);
  });

  it('keeps grey text readable for the kit, for Radix and for a tinted grey of a theme', () => {
    const contrast = new ScaleContrast(SCALE_MODEL);

    expect(missingOf(contrast.greyText('light'))).toEqual(NOTHING);
    expect(missingOf(contrast.greyText('dark'))).toEqual(NOTHING);
  });

  it('moves the text no further than the thresholds ask', () => {
    const contrast = new ScaleContrast(SCALE_MODEL);

    expect(contrast.basesWithSpare('light', SPARE_LIGHTNESS, ENOUGH)).toBe(0);
    expect(contrast.basesWithSpare('dark', SPARE_LIGHTNESS, ENOUGH)).toBe(0);
  });

  it('moves only the lightness: down on a light fill and up on a dark one', () => {
    const contrast = new ScaleContrast(SCALE_MODEL);
    const faint = fromOklch(0.7, 0.1, 40);
    const dim = fromOklch(0.5, 0.1, 40);

    const onPale = contrast.moved('light', faint, PALE);
    const onDeep = contrast.moved('dark', dim, DEEP);

    expect(onPale).toEqual({ ...faint, l: onPale.l });
    expect(onPale.l).toBeLessThan(faint.l);
    expect(onDeep).toEqual({ ...dim, l: onDeep.l });
    expect(onDeep.l).toBeGreaterThan(dim.l);
  });

  it('leaves a readable text as the formula gives it', () => {
    const contrast = new ScaleContrast(SCALE_MODEL);
    const strong = fromOklch(0.3, 0.1, 40);
    const bright = fromOklch(0.95, 0.04, 40);

    expect(contrast.moved('light', strong, PALE)).toEqual(strong);
    expect(contrast.moved('dark', bright, DEEP)).toEqual(bright);
  });

  it('moves no text of the kit a second time', () => {
    const contrast = new ScaleContrast(SCALE_MODEL);

    expect(contrast.secondPassShift('light')).toBeLessThan(SAME_COLOUR);
    expect(contrast.secondPassShift('dark')).toBeLessThan(SAME_COLOUR);
  });

  it('puts contrast before the order of the text steps for a pure magenta in the dark scheme', () => {
    const contrast = new ScaleContrast(SCALE_MODEL);
    const { text, strong } = contrast.textLightness('dark', MAGENTA);

    expect(text).toBeGreaterThan(strong);
    expect(missingOf(contrast.textOf('dark', MAGENTA))).toEqual(NOTHING);
  });
});
