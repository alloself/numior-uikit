import { describe, expect, it } from 'vite-plus/test';
import { SCALE_MODEL } from '../scale/model.ts';
import { hexToOklab } from '../scale/oklab.ts';
import { ScaleLabels } from './drivers/scale-labels.ts';

const SAME_COLOUR = 1e-6;
const ENOUGH_RATIO = 4.5;
const ENOUGH_CONTRAST = 60;
const LOWEST_CONTRAST = 45;
const NEXT_TO_EQUAL = 2.2;
const RED = hexToOklab('#e53935');
const TEAL = hexToOklab('#00897b');
const YELLOW = hexToOklab('#ffd400');

describe('label on a fill', () => {
  it('writes in CSS the label of the model for any fill in either scheme', () => {
    const labels = new ScaleLabels(SCALE_MODEL);

    expect(labels.gapToModel('light')).toBeLessThan(SAME_COLOUR);
    expect(labels.gapToModel('dark')).toBeLessThan(SAME_COLOUR);
  });

  it('writes the same label on the class of an own accent and on an accent preset', () => {
    const labels = new ScaleLabels(SCALE_MODEL);

    expect(labels.accentGapToModel('light')).toBeLessThan(SAME_COLOUR);
    expect(labels.accentGapToModel('dark')).toBeLessThan(SAME_COLOUR);
    expect(labels.accentKeyGapToModel('light')).toBeLessThan(SAME_COLOUR);
    expect(labels.accentKeyGapToModel('dark')).toBeLessThan(SAME_COLOUR);
  });

  it('takes white or a dark shade, whichever APCA reads better at rest, under the pointer and pressed', () => {
    const labels = new ScaleLabels(SCALE_MODEL);

    expect(labels.lostToOtherLabel('light')).toBeLessThan(NEXT_TO_EQUAL);
    expect(labels.lostToOtherLabel('dark')).toBeLessThan(NEXT_TO_EQUAL);
    expect(labels.lowestContrast('light').contrast).toBeGreaterThan(LOWEST_CONTRAST);
    expect(labels.lowestContrast('dark').contrast).toBeGreaterThan(LOWEST_CONTRAST);
  });

  it('keeps white on red and teal, where WCAG alone would ask for black, and goes dark on yellow', () => {
    const labels = new ScaleLabels(SCALE_MODEL);

    expect(labels.isWhiteOn('light', RED)).toBe(true);
    expect(labels.isWhiteOn('light', TEAL)).toBe(true);
    expect(labels.isWhiteOn('light', YELLOW)).toBe(false);
    expect(labels.isWhiteOn('dark', YELLOW)).toBe(false);
  });

  it('tints a dark label with the fill only where the text stays as readable as black needs to be', () => {
    const labels = new ScaleLabels(SCALE_MODEL);

    expect(labels.darkLabelsShortOf('light', ENOUGH_CONTRAST)).toBe(0);
    expect(labels.darkLabelsShortOf('dark', ENOUGH_CONTRAST)).toBe(0);
  });

  it('passes WCAG 4.5 and APCA Lc 60 on every kit tone and accent preset in all three states', () => {
    const labels = new ScaleLabels(SCALE_MODEL);
    const light = labels.contrastOfKit('light');
    const dark = labels.contrastOfKit('dark');

    expect(light.ratio).toBeGreaterThanOrEqual(ENOUGH_RATIO);
    expect(light.contrast).toBeGreaterThanOrEqual(ENOUGH_CONTRAST);
    expect(dark.ratio).toBeGreaterThanOrEqual(ENOUGH_RATIO);
    expect(dark.contrast).toBeGreaterThanOrEqual(ENOUGH_CONTRAST);
  });

  it('gives the theme a label key for every tone and the computed label to the general accent class and every preset', () => {
    const labels = new ScaleLabels(SCALE_MODEL);

    expect(labels.tonesWithoutThemeKey).toEqual([]);
    expect(labels.accentClassesWithoutLabel).toEqual([]);
  });
});
