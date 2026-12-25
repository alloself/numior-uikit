import { describe, expect, it } from 'vite-plus/test';
import { SCALE_MODEL } from '../scale/model.ts';
import { ScaleProbe } from './drivers/scale-probe.ts';

const MEAN_GAP = 1.2;
const WORST_GAP = 5;
const TEXT_MEAN_GAP = 2;
const GREY_MEAN_GAP = 0.25;
const GREY_WORST_GAP = 0.6;
const GREY_TEXT_GAPS = { light: 1, dark: 3.2 };
const STEP_TEN_MEAN_GAP = 0.9;
const STEP_TEN_WORST_GAP = 2.4;
const ROUNDING = 0.00015;
const HUE_TURNS = { light: 8.5, dark: 10.5 };
const GREY = 1e-9;

describe('colour scale model', () => {
  it('follows the 23 Radix scales in both schemes on every step but the text one', () => {
    const probe = new ScaleProbe(SCALE_MODEL);

    expect(probe.scaleNames).toHaveLength(23);
    expect(probe.closeness('light').mean).toBeLessThan(MEAN_GAP);
    expect(probe.closeness('light').worst).toBeLessThan(WORST_GAP);
    expect(probe.closeness('dark').mean).toBeLessThan(MEAN_GAP);
    expect(probe.closeness('dark').worst).toBeLessThan(WORST_GAP);
  });

  it('follows the text step of the Radix scales before the contrast rule moves it', () => {
    const probe = new ScaleProbe(SCALE_MODEL);

    expect(probe.textFormulaCloseness('light').mean).toBeLessThan(TEXT_MEAN_GAP);
    expect(probe.textFormulaCloseness('light').worst).toBeLessThan(WORST_GAP);
    expect(probe.textFormulaCloseness('dark').mean).toBeLessThan(TEXT_MEAN_GAP);
    expect(probe.textFormulaCloseness('dark').worst).toBeLessThan(WORST_GAP);
  });

  it('follows the six Radix grey scales with a plain ladder on every step but the text one', () => {
    const probe = new ScaleProbe(SCALE_MODEL);

    expect(probe.greyNames).toHaveLength(6);
    expect(probe.greyCloseness('light').mean).toBeLessThan(GREY_MEAN_GAP);
    expect(probe.greyCloseness('light').worst).toBeLessThan(GREY_WORST_GAP);
    expect(probe.greyCloseness('dark').mean).toBeLessThan(GREY_MEAN_GAP);
    expect(probe.greyCloseness('dark').worst).toBeLessThan(GREY_WORST_GAP);
  });

  it('moves grey text away from Radix no further than contrast asks', () => {
    const probe = new ScaleProbe(SCALE_MODEL);

    expect(probe.greyCloseness('light', [11]).worst).toBeLessThan(GREY_TEXT_GAPS.light);
    expect(probe.greyCloseness('dark', [11]).worst).toBeLessThan(GREY_TEXT_GAPS.dark);
  });

  it('follows step ten of the Radix scales, counted from the base colour', () => {
    const probe = new ScaleProbe(SCALE_MODEL);

    expect(probe.closeness('light', [10]).mean).toBeLessThan(STEP_TEN_MEAN_GAP);
    expect(probe.closeness('light', [10]).worst).toBeLessThan(STEP_TEN_WORST_GAP);
    expect(probe.closeness('dark', [10]).mean).toBeLessThan(STEP_TEN_MEAN_GAP);
    expect(probe.closeness('dark', [10]).worst).toBeLessThan(STEP_TEN_WORST_GAP);
  });

  it('makes step ten darker than the base colour in the light scheme and lighter in the dark one', () => {
    const probe = new ScaleProbe(SCALE_MODEL);

    expect(probe.stepTenTowardsLabel('light')).toBe(0);
    expect(probe.stepTenTowardsLabel('dark')).toBe(0);
  });

  it('never makes a text step lighter than the base colour in the light scheme', () => {
    const probe = new ScaleProbe(SCALE_MODEL);

    expect(probe.textStepsLighterThanBase('light')).toBe(0);
    expect(probe.textStepsLighterThanBase('dark')).toBeGreaterThan(0);
  });

  it('keeps step twelve the strongest text step for every base colour of the gamut', () => {
    const probe = new ScaleProbe(SCALE_MODEL);

    expect(probe.textStepsOutOfOrder('light')).toBe(0);
    expect(probe.textStepsOutOfOrder('dark')).toBe(0);
  });

  it('holds the numbers the fit of the Radix scales gives', () => {
    const probe = new ScaleProbe(SCALE_MODEL);

    expect(probe.driftFromFit()).toBeLessThan(ROUNDING);
  });

  it('keeps steps one to eight in order of lightness for every base colour of the gamut', () => {
    const probe = new ScaleProbe(SCALE_MODEL);

    expect(probe.basesOutOfOrder('light')).toBe(0);
    expect(probe.basesOutOfOrder('dark')).toBe(0);
  });

  it('keeps every step inside the lightness range', () => {
    const probe = new ScaleProbe(SCALE_MODEL);
    const [lightFloor, lightCeiling] = probe.lightnessRange('light');
    const [darkFloor, darkCeiling] = probe.lightnessRange('dark');

    expect(lightFloor).toBeGreaterThan(0);
    expect(lightCeiling).toBeLessThan(1);
    expect(darkFloor).toBeGreaterThan(0);
    expect(darkCeiling).toBeLessThanOrEqual(1);
  });

  it('barely turns the hue of a tinted step for any base colour of the gamut', () => {
    const probe = new ScaleProbe(SCALE_MODEL);

    expect(probe.largestHueTurn('light')).toBeLessThan(HUE_TURNS.light);
    expect(probe.largestHueTurn('dark')).toBeLessThan(HUE_TURNS.dark);
  });

  it('gives a neutral scale for white, black and grey', () => {
    const probe = new ScaleProbe(SCALE_MODEL);

    expect(probe.greyChroma('light')).toBeLessThan(GREY);
    expect(probe.greyChroma('dark')).toBeLessThan(GREY);
  });
});
