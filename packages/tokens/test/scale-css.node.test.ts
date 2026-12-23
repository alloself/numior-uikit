import { describe, expect, it } from 'vite-plus/test';
import { SCALE_MODEL } from '../scale/model.ts';
import { ScaleStyles } from './drivers/scale-styles.ts';

const SAME_COLOUR = 0.00002;
const STEP_PROPERTIES = 60;

describe('colour scale CSS', () => {
  it('computes the colours of the model for every tone and for grey', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.gapToModel('light')).toBeLessThan(SAME_COLOUR);
    expect(styles.gapToModel('dark')).toBeLessThan(SAME_COLOUR);
  });

  it('computes the same colours on an accent class in either scheme', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.accentGapToModel('light')).toBeLessThan(SAME_COLOUR);
    expect(styles.accentGapToModel('dark')).toBeLessThan(SAME_COLOUR);
  });

  it('registers every step as a colour property and leaves the data colour a plain variable', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.registered).toHaveLength(STEP_PROPERTIES);
    expect(styles.registered).not.toContain('--nui-primary-data');
    expect(styles.registered).toContain('--nui-info-12');
    expect(styles.registered).toContain('--nui-gray-1');
  });

  it('writes four steps as relative colours over the shared formulas', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.valueOf('light', '--nui-primary-5')).toBe(
      'oklab(from var(--nui-primary-data) calc(var(--nui-scale-light-5-l)) calc(var(--nui-scale-light-5-a)) calc(var(--nui-scale-light-5-b)) / 1)',
    );

    expect(styles.valueOf('dark', '--nui-error-12')).toBe(
      'oklab(from var(--nui-error-data) calc(var(--nui-scale-dark-12-l)) calc(var(--nui-scale-dark-12-a)) calc(var(--nui-scale-dark-12-b)) / 1)',
    );
  });

  it('mixes the other six steps from the formula steps and paper', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.valueOf('light', '--nui-success-3')).toMatch(
      /^color-mix\(in oklab, white [\d.]+%, var\(--nui-success-5\)\)$/,
    );

    expect(styles.valueOf('dark', '--nui-warning-4')).toMatch(
      /^color-mix\(in oklab, var\(--nui-warning-5\) [\d.]+%, black\)$/,
    );
  });

  it('caps the lightness of the text steps by the base colour only in the light scheme', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.sharedValueOf('--nui-scale-light-11-l')).toMatch(/^min\(.+, alpha\)$/);
    expect(styles.sharedValueOf('--nui-scale-light-12-l')).toMatch(/^min\(.+, alpha\)$/);
    expect(styles.sharedValueOf('--nui-scale-light-8-l')).not.toMatch(/^min\(/);
    expect(styles.sharedValueOf('--nui-scale-dark-11-l')).not.toMatch(/^min\(/);
  });

  it('takes grey from a ladder over the grey colour of the theme', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.valueOf('light', '--nui-gray-12')).toMatch(
      /^oklab\(from var\(--color-gray\) [\d.]+ calc\(.+\) calc\(.+\)\)$/,
    );
  });

  it('keeps the stylesheets of the package equal to what the model emits', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.committedScale).toBe(styles.renderedScale);
    expect(styles.committedAccent).toBe(styles.renderedAccent);
  });

  it('names every step in the theme', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.stepsWithoutThemeKey).toEqual([]);
  });

  it('stays within what the kit style check and every engine accept', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.text).not.toMatch(/(?:oklch|lch|hsl|hwb)\(from/);
    expect(styles.text).not.toMatch(/calc\(l[-+]/);
    expect(styles.text).not.toMatch(/NaN|Infinity|undefined/);
    expect(styles.text).not.toMatch(/(?:sin|cos|atan2|pow|if)\(/);
  });
});
