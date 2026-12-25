import { describe, expect, it } from 'vite-plus/test';
import { SCALE_MODEL } from '../scale/model.ts';
import { ScaleStyles } from './drivers/scale-styles.ts';
import { ROUNDED_MIX_DIGITS } from './support/css-colour.ts';

const SAME_COLOUR = 0.00002;
const STEP_PROPERTIES = 66;
const TEXT_STAGES = 10;
const LABELS = 7;
const NEUTRALS = 10;
const INSIDE_SRGB = 0.005;
const OWN_ACCENT = '.nui-theme--accent';

describe('colour scale CSS', () => {
  it('computes the colours of the model for every tone and for grey', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.gapToModel('light')).toBeLessThan(SAME_COLOUR);
    expect(styles.gapToModel('dark')).toBeLessThan(SAME_COLOUR);
  });

  it('computes the colours of the model in an engine that rounds the alpha of a mix', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.gapToModel('light', ROUNDED_MIX_DIGITS)).toBeLessThan(SAME_COLOUR);
    expect(styles.gapToModel('dark', ROUNDED_MIX_DIGITS)).toBeLessThan(SAME_COLOUR);
  });

  it('computes the same colours of every tone and of grey on the class of an own accent in either scheme', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.accentGapToModel('light')).toBeLessThan(SAME_COLOUR);
    expect(styles.accentGapToModel('dark')).toBeLessThan(SAME_COLOUR);
  });

  it('recomputes the primary scale on the class of an own accent as on every accent preset', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.accentPresets).toContain('.nui-theme--accent-slate');
    expect(styles.accentScopes).toEqual([OWN_ACCENT, ...styles.accentPresets]);
  });

  it('registers every step as a colour property and leaves the colours that carry a number plain variables', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.registered).toHaveLength(STEP_PROPERTIES + TEXT_STAGES + LABELS + NEUTRALS);
    expect(styles.registered).not.toContain('--nui-primary-data');
    expect(styles.registered).not.toContain('--nui-primary-11-goal');
    expect(styles.registered).toContain('--nui-primary-11-near');
    expect(styles.registered).toContain('--nui-info-12');
    expect(styles.registered).toContain('--nui-gray-1');
  });

  it('writes the formula steps as relative colours over the shared formulas', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.valueOf('light', '--nui-primary-5')).toBe(
      'oklab(from var(--nui-primary-data) calc(var(--nui-scale-light-5-l)) calc(var(--nui-scale-light-5-a)) calc(var(--nui-scale-light-5-b)) / 1)',
    );

    expect(styles.valueOf('dark', '--nui-error-12')).toBe(
      'oklab(from var(--nui-error-data) calc(var(--nui-scale-dark-12-l)) calc(var(--nui-scale-dark-12-a)) calc(var(--nui-scale-dark-12-b)) / 1)',
    );
  });

  it('takes the text step to the lightness that step five of its own tone asks for', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.valueOf('light', '--nui-info-11-goal')).toBe(
      'color(from var(--nui-info-5) srgb-linear var(--nui-scale-light-ink-goal))',
    );

    expect(styles.valueOf('dark', '--nui-info-11-goal')).toBe(
      'color(from var(--nui-info-5) srgb-linear var(--nui-scale-dark-ink-goal))',
    );

    expect(styles.valueOf('light', '--nui-info-11')).toBe(
      'oklab(from color(from oklab(from color-mix(in oklab, var(--nui-info-11-near), var(--nui-info-11-goal)) var(--nui-scale-ink-split)) srgb-linear var(--nui-scale-light-ink-gap)) calc(l - 1.5 * alpha) a b / 1)',
    );
  });

  it('shifts the lightness of a ready colour in the text step alone', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.stepsShiftingLightness).toEqual([
      '--nui-primary-11-near',
      '--nui-primary-11',
      '--nui-success-11-near',
      '--nui-success-11',
      '--nui-warning-11-near',
      '--nui-warning-11',
      '--nui-error-11-near',
      '--nui-error-11',
      '--nui-info-11-near',
      '--nui-info-11',
    ]);
  });

  it('counts the lightness of step ten from the base colour, in the formulas and in the grey ladder', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.sharedValueOf('--nui-scale-light-10-l')).toMatch(/^clamp\(0, alpha \+ .+, 1\)$/);
    expect(styles.sharedValueOf('--nui-scale-dark-10-l')).toMatch(/^clamp\(0, alpha \+ .+, 1\)$/);

    expect(styles.valueOf('dark', '--nui-info-10')).toBe(
      'oklab(from var(--nui-info-data) calc(var(--nui-scale-dark-10-l)) calc(var(--nui-scale-dark-10-a)) calc(var(--nui-scale-dark-10-b)) / 1)',
    );

    expect(styles.valueOf('light', '--nui-gray-10')).toMatch(
      /^oklab\(from var\(--color-gray\) clamp\(0, l \+ -[\d.]+, 1\) calc\(.+\) calc\(.+\)\)$/,
    );
  });

  it('keeps step ten of every kit colour inside sRGB in both schemes', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.stepTenOutsideSrgb('light')).toBeLessThan(INSIDE_SRGB);
    expect(styles.stepTenOutsideSrgb('dark')).toBeLessThan(INSIDE_SRGB);
  });

  it('mixes the other six steps from the formula steps and paper', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.valueOf('light', '--nui-success-3')).toMatch(
      /^color-mix\(in oklab, white [\d.]+%, var\(--nui-success-5\)\)$/,
    );

    expect(styles.valueOf('dark', '--nui-warning-4')).toMatch(
      /^color-mix\(in oklab, color-mix\(in oklab, var\(--nui-warning-5\) [\d.]+%, black\) [\d.]+%, white\)$/,
    );
  });

  it('keeps the text steps darker than step ten only in the light scheme', () => {
    const styles = new ScaleStyles(SCALE_MODEL);

    expect(styles.sharedValueOf('--nui-scale-light-11-l')).toMatch(
      /^min\(.+, max\(\(var\(--nui-scale-light-10-l\)\) - 0\.03, 0\)\)$/,
    );

    expect(styles.sharedValueOf('--nui-scale-light-12-l')).toMatch(
      /^min\(.+, max\(\(var\(--nui-scale-light-10-l\)\) - 0\.06, 0\)\)$/,
    );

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
    expect(styles.text).not.toMatch(/NaN|Infinity|undefined/);
    expect(styles.text).not.toMatch(/(?:sin|cos|atan2|if)\(/);
  });
});
