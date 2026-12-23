import { describe, expect, it } from 'vite-plus/test';
import { SCALE_MODEL } from '../scale/model.ts';
import { ScaleProbe } from './drivers/scale-probe.ts';

const MEAN_GAP = 0.9;
const WORST_GAP = 3;
const ROUNDING = 0.00015;
const HUE_TURN = 45;
const GREY = 1e-9;

describe('colour scale model', () => {
  it('follows the 23 Radix scales in both schemes', () => {
    const probe = new ScaleProbe(SCALE_MODEL);

    expect(probe.scaleNames).toHaveLength(23);
    expect(probe.closeness('light').mean).toBeLessThan(MEAN_GAP);
    expect(probe.closeness('light').worst).toBeLessThan(WORST_GAP);
    expect(probe.closeness('dark').mean).toBeLessThan(MEAN_GAP);
    expect(probe.closeness('dark').worst).toBeLessThan(WORST_GAP);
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
    expect(darkCeiling).toBeLessThan(1);
  });

  it('turns the hue of a tinted step by less than an eighth of the circle', () => {
    const probe = new ScaleProbe(SCALE_MODEL);

    expect(probe.largestHueTurn('light')).toBeLessThan(HUE_TURN);
    expect(probe.largestHueTurn('dark')).toBeLessThan(HUE_TURN);
  });

  it('gives a neutral scale for white, black and grey', () => {
    const probe = new ScaleProbe(SCALE_MODEL);

    expect(probe.greyChroma('light')).toBeLessThan(GREY);
    expect(probe.greyChroma('dark')).toBeLessThan(GREY);
  });
});
