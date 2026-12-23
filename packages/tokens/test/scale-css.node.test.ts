import { describe, expect, it } from 'vite-plus/test';
import { SCALE_MODEL } from '../scale/model.ts';
import { ScaleSheet } from './drivers/scale-sheet.ts';

const SAME_COLOUR = 0.00002;

describe('colour scale CSS', () => {
  it('computes the colours of the model in both schemes', () => {
    const sheet = new ScaleSheet(SCALE_MODEL);

    expect(sheet.gapToModel('light')).toBeLessThan(SAME_COLOUR);
    expect(sheet.gapToModel('dark')).toBeLessThan(SAME_COLOUR);
  });

  it('writes four steps as relative colours of the data colour', () => {
    const sheet = new ScaleSheet(SCALE_MODEL);

    expect(sheet.valueOf('light', 5)).toMatch(/^oklab\(from var\(--data\) calc\(/);
    expect(sheet.valueOf('light', 8)).toMatch(/^oklab\(from var\(--data\) calc\(/);
    expect(sheet.valueOf('dark', 11)).toMatch(/^oklab\(from var\(--data\) calc\(/);
    expect(sheet.valueOf('dark', 12)).toMatch(/^oklab\(from var\(--data\) calc\(/);
  });

  it('mixes the other six steps from the formula steps and paper', () => {
    const sheet = new ScaleSheet(SCALE_MODEL);

    expect(sheet.valueOf('light', 3)).toBe('color-mix(in oklab, white 56.86%, var(--step-5))');
    expect(sheet.valueOf('light', 1)).toMatch(/^color-mix\(in oklab, color-mix\(in oklab, white /);

    expect(sheet.valueOf('dark', 4)).toMatch(
      /^color-mix\(in oklab, var\(--step-5\) [\d.]+%, black\)$/,
    );
  });

  it('stays within what the kit style check and every engine accept', () => {
    const sheet = new ScaleSheet(SCALE_MODEL);

    expect(sheet.text).not.toMatch(/\b(?:oklch|lch|hsl|hwb)\(/);
    expect(sheet.text).not.toMatch(/NaN|Infinity|undefined/);
    expect(sheet.text).not.toMatch(/\b(?:sin|cos|atan2|pow|if)\(/);
  });
});
