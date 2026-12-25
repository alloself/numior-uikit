import { describe, expect, it } from 'vite-plus/test';
import { SCALE_MODEL } from '../scale/model.ts';
import { Scheme } from '../scale/scale.types.ts';
import { ScaleAlphas } from './drivers/scale-alphas.ts';

const SAME_LEVEL = 0.01;
const PAPER_LEVELS = 27;
const ROUNDING = 0.5;
const SAME_ALPHA = 0.001;
const ALPHA_STEPS = 72;
const PUBLISHED_STEPS = 744;
const SCHEME_SCOPES = 3;
const CLOSE_DIGITS = 4;
const HIDDEN_SHARE = 1 / 3;
const KIT_LOSS_LEVELS = 20;
const ONE_LEVEL = 1;
const LIFTED_SHARE = (85 - 27) / (255 - 27);
const BYTE = 255;

describe('alpha steps of the colour scale', () => {
  it('writes in CSS the alpha colour of the model for any solid colour in either scheme', () => {
    const alphas = new ScaleAlphas(SCALE_MODEL);

    expect(alphas.gapToModel(Scheme.Light)).toBeLessThan(SAME_LEVEL);
    expect(alphas.gapToModel(Scheme.Dark)).toBeLessThan(SAME_LEVEL);
  });

  it('lays an alpha step over white as its solid step, whatever the colour', () => {
    const alphas = new ScaleAlphas(SCALE_MODEL);

    expect(alphas.widestGapToSolid(Scheme.Light)).toBeLessThan(SAME_LEVEL);
  });

  it('lays an alpha step over the dark paper as its solid step when no channel is darker than the paper beside a lighter one', () => {
    const alphas = new ScaleAlphas(SCALE_MODEL);

    expect(alphas.gapToSolidWhereItFits(Scheme.Dark)).toBeLessThan(SAME_LEVEL);
  });

  it('loses no more than the level of the dark paper where a step does not fit', () => {
    const alphas = new ScaleAlphas(SCALE_MODEL);

    expect(alphas.widestGapToSolid(Scheme.Dark)).toBeGreaterThan(1);
    expect(alphas.widestGapToSolid(Scheme.Dark)).toBeLessThan(PAPER_LEVELS);
  });

  it('loses under twenty levels on the colours of the kit and nothing in the light scheme', () => {
    const alphas = new ScaleAlphas(SCALE_MODEL);

    expect(alphas.gapToSolidOfKitColours(Scheme.Light)).toBeLessThan(SAME_LEVEL);
    expect(alphas.gapToSolidOfKitColours(Scheme.Dark)).toBeGreaterThan(1);
    expect(alphas.gapToSolidOfKitColours(Scheme.Dark)).toBeLessThan(KIT_LOSS_LEVELS);
  });

  it('keeps every grey step of the kit within a level over the paper of either scheme', () => {
    const alphas = new ScaleAlphas(SCALE_MODEL);

    expect(alphas.gapToSolidOfKitGrey(Scheme.Light)).toBeLessThan(SAME_LEVEL);
    expect(alphas.gapToSolidOfKitGrey(Scheme.Dark)).toBeLessThan(ONE_LEVEL);
  });

  it('leaves the paper itself transparent', () => {
    const alphas = new ScaleAlphas(SCALE_MODEL);

    expect(alphas.alphaFor(Scheme.Light, '#ffffff').alpha).toBeCloseTo(0, CLOSE_DIGITS);
    expect(alphas.alphaFor(Scheme.Dark, '#18181b').alpha).toBeCloseTo(0, CLOSE_DIGITS);
    expect(Number.isFinite(alphas.alphaFor(Scheme.Light, '#ffffff').red)).toBe(true);
    expect(Number.isFinite(alphas.alphaFor(Scheme.Dark, '#18181b').blue)).toBe(true);
  });

  it('turns a colour darker than the dark paper into black over the share of the paper it hides', () => {
    const alphas = new ScaleAlphas(SCALE_MODEL);

    const black = alphas.alphaFor(Scheme.Dark, '#000000');
    const nearBlack = alphas.alphaFor(Scheme.Dark, '#101012');

    expect(black.alpha).toBeCloseTo(1, CLOSE_DIGITS);
    expect(black.green).toBeCloseTo(0, CLOSE_DIGITS);
    expect(nearBlack.alpha).toBeCloseTo(HIDDEN_SHARE, CLOSE_DIGITS);
    expect(nearBlack.green).toBeCloseTo(0, CLOSE_DIGITS);
  });

  it('lightens the dark paper by the share of the way to white that the lightest channel has gone', () => {
    const alphas = new ScaleAlphas(SCALE_MODEL);

    const lifted = alphas.alphaFor(Scheme.Dark, '#183355');

    expect(lifted.alpha).toBeCloseTo(LIFTED_SHARE, CLOSE_DIGITS);
    expect(lifted.red * BYTE).toBeCloseTo(24, 2);
    expect(lifted.green * BYTE).toBeCloseTo(24 + (51 - 24) / LIFTED_SHARE, 2);
    expect(lifted.blue * BYTE).toBeCloseTo(255, 2);
  });

  it('stays as close to the solid step as the alpha colours Radix publishes for its own scales', () => {
    const alphas = new ScaleAlphas(SCALE_MODEL);

    expect(alphas.publishedSteps).toBe(PUBLISHED_STEPS);
    expect(alphas.fartherThanPublished(Scheme.Light)).toBeLessThan(ROUNDING);
    expect(alphas.fartherThanPublished(Scheme.Dark)).toBeLessThan(ROUNDING);
  });

  it('gives in the light scheme the alpha Radix publishes', () => {
    const alphas = new ScaleAlphas(SCALE_MODEL);

    expect(alphas.alphaGapToPublished(Scheme.Light)).toBeLessThan(SAME_ALPHA);
  });

  it('reads every alpha step from the solid step of the same number', () => {
    const alphas = new ScaleAlphas(SCALE_MODEL);

    expect(alphas.keys).toHaveLength(ALPHA_STEPS);
    expect(alphas.keysOffTheirStep).toEqual([]);

    expect(alphas.valueOf('--color-gray-a6')).toBe(
      'color(from color(from var(--color-gray-6, var(--nui-gray-6)) srgb r g b / calc(var(--nui-scale-alpha-cover))) srgb var(--nui-scale-alpha-channels))',
    );

    expect(alphas.valueOf('--color-info-a9')).toContain(
      'from var(--color-info-9, var(--color-info)) srgb',
    );
  });

  it('names every alpha step in the theme and nothing else of that shape', () => {
    const alphas = new ScaleAlphas(SCALE_MODEL);

    expect(alphas.keysToWrite).toEqual([]);
    expect(alphas.keysToRemove).toEqual([]);
  });

  it('declares the texts of a scheme in each of its scopes, with both directions only in the dark one', () => {
    const alphas = new ScaleAlphas(SCALE_MODEL);

    expect(alphas.scopesDeclaring('--nui-scale-alpha-cover')).toBe(SCHEME_SCOPES);
    expect(alphas.scopesDeclaring('--nui-scale-alpha-channels')).toBe(SCHEME_SCOPES);
    expect(alphas.schemeText(Scheme.Light, '--nui-scale-alpha-cover')).toBe('1 - min(r, g, b)');

    expect(alphas.schemeText(Scheme.Dark, '--nui-scale-alpha-cover')).toMatch(
      /^max\((max\(\(r - .+\)), min\(1 - min\(r \/ [\d.]+, g \/ [\d.]+, b \/ [\d.]+\), 1 - \d+ \* \1\)\)$/,
    );
  });
});
