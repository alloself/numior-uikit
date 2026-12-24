import { max, min } from 'lodash-es';
import { describe, expect, it } from 'vite-plus/test';
import { SCALE_MODEL } from '../scale/model.ts';
import { FillState, Scheme } from '../scale/scale.types.ts';
import { ScaleStyles } from './drivers/scale-styles.ts';

const SAME_COLOUR = 0.00002;
const INSIDE_SRGB = 0.005;
const SHOWN_STEP = 2.5;
const SHOWN_STEP_OF_SAMPLE = 2;
const SHOWN_PRESS = 1;
const PAST_HOVER = 0.015;
const BLACK = 0;
const NEAR_BLACK = 0.145;
const NEAR_WHITE = 0.985;
const WHITE = 1;
const MIDDLE = 0.5;
const BRIGHT = 0.85;
const RADIX_STEP = 0.06;
const WHITE_CAP = 0.24;
const CLOSE_DIGITS = 4;
const ROUNDING = 0.0001;

describe('state colours of a solid fill', () => {
  it('writes in CSS the hover and the pressed colour of the model for any base colour', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.stateGapToModel(Scheme.Light, FillState.Hover)).toBeLessThan(SAME_COLOUR);
    expect(styles.stateGapToModel(Scheme.Dark, FillState.Hover)).toBeLessThan(SAME_COLOUR);
    expect(styles.stateGapToModel(Scheme.Light, FillState.Pressed)).toBeLessThan(SAME_COLOUR);
    expect(styles.stateGapToModel(Scheme.Dark, FillState.Pressed)).toBeLessThan(SAME_COLOUR);
  });

  it('writes the state keys of every tone as the primary formula over the colour of that tone', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.stateKeysOffPrimaryFormula).toEqual([]);
  });

  it('gives every kit colour step ten of its scale as the hover colour', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.hoverGapToStepTen(Scheme.Light)).toBeLessThan(SAME_COLOUR);
    expect(styles.hoverGapToStepTen(Scheme.Dark)).toBeLessThan(SAME_COLOUR);
  });

  it('gives every Radix base colour step ten as the hover colour, but for the dark yellow that has no room for it', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.referenceScalesOffStepTen(Scheme.Light)).toEqual([]);
    expect(styles.referenceScalesOffStepTen(Scheme.Dark)).toEqual(['yellow']);
  });

  it('darkens every kit colour on the screen in the light scheme and lightens it in the dark one', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(max(styles.shownHoverMovesOfKit(Scheme.Light))).toBeLessThan(-SHOWN_STEP);
    expect(min(styles.shownHoverMovesOfKit(Scheme.Dark))).toBeGreaterThan(SHOWN_STEP);
  });

  it('moves a fill without room for the step towards its label in either scheme', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.shownHoverMove(Scheme.Light, BLACK)).toBeGreaterThan(SHOWN_STEP);
    expect(styles.shownHoverMove(Scheme.Light, NEAR_BLACK)).toBeGreaterThan(SHOWN_STEP);
    expect(styles.shownHoverMove(Scheme.Dark, BLACK)).toBeGreaterThan(SHOWN_STEP);
    expect(styles.shownHoverMove(Scheme.Dark, NEAR_WHITE)).toBeLessThan(-SHOWN_STEP);
    expect(styles.shownHoverMove(Scheme.Dark, WHITE)).toBeLessThan(-SHOWN_STEP);
  });

  it('shows a hover step on the screen for a grey fill of any lightness and for every colour of the gamut sample', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.faintestHover(Scheme.Light)).toBeGreaterThan(SHOWN_STEP);
    expect(styles.faintestHover(Scheme.Dark)).toBeGreaterThan(SHOWN_STEP);
    expect(styles.faintestHoverOfSample(Scheme.Light)).toBeGreaterThan(SHOWN_STEP_OF_SAMPLE);
    expect(styles.faintestHoverOfSample(Scheme.Dark)).toBeGreaterThan(SHOWN_STEP_OF_SAMPLE);
  });

  it('moves a pressed grey fill of any lightness further the way its hover colour went', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.faintestPress(Scheme.Light)).toBeGreaterThan(SHOWN_PRESS);
    expect(styles.faintestPress(Scheme.Dark)).toBeGreaterThan(SHOWN_PRESS);
  });

  it('lifts a pressed fill in the dark scheme by the Radix step and never by more than a quarter of the way to white', () => {
    const styles = new ScaleStyles(SCALE_MODEL);
    const middle = styles.pressRise(Scheme.Dark, MIDDLE);
    const bright = styles.pressRise(Scheme.Dark, BRIGHT);

    expect(middle.by / middle.from).toBeCloseTo(RADIX_STEP, CLOSE_DIGITS);
    expect(bright.by / (1 - bright.from)).toBeCloseTo(WHITE_CAP, CLOSE_DIGITS);
    expect(styles.steepestPressShare(Scheme.Dark)).toBeLessThan(WHITE_CAP + ROUNDING);
  });

  it('darkens a pressed fill in the light scheme by the Radix step', () => {
    const styles = new ScaleStyles(SCALE_MODEL);
    const middle = styles.pressRise(Scheme.Light, MIDDLE);

    expect(-middle.by / middle.from).toBeCloseTo(RADIX_STEP, CLOSE_DIGITS);
  });

  it('moves the pressed colour of every kit colour past its hover colour and keeps it inside sRGB', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.pressedPastHover(Scheme.Light)).toBeGreaterThan(PAST_HOVER);
    expect(styles.pressedPastHover(Scheme.Dark)).toBeGreaterThan(PAST_HOVER);
    expect(styles.pressedOutsideSrgb(Scheme.Light)).toBeLessThan(INSIDE_SRGB);
    expect(styles.pressedOutsideSrgb(Scheme.Dark)).toBeLessThan(INSIDE_SRGB);
  });

  it('holds in the theme exactly the state keys the scale emits', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.stateKeysToWrite).toEqual([]);
    expect(styles.stateKeysToRemove).toEqual([]);
  });
});
