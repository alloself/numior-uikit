import { describe, expect, it } from 'vite-plus/test';
import { SCALE_MODEL } from '../scale/model.ts';
import { NeutralKey, Scheme } from '../scale/scale.types.ts';
import { ScaleSurfaces } from './drivers/scale-surfaces.ts';

const SAME_COLOUR = 0.0001;
const HALF_LEVEL = 0.002;
const UNSEEN_LIGHT = 0.002;
const UNSEEN_DARK = 0.02;
const ENOUGH_RATIO = 4.5;
const ENOUGH_CONTRAST = 60;

describe('text, borders and soft fills on the colour scale', () => {
  it('names in the theme every neutral key and soft fill as the generator writes them', () => {
    const surfaces = new ScaleSurfaces(SCALE_MODEL);

    expect(surfaces.neutralKeysToWrite).toEqual([]);
    expect(surfaces.softKeysToWrite).toEqual([]);
  });

  it('gives text and borders the grey step of their role in either scheme', () => {
    const surfaces = new ScaleSurfaces(SCALE_MODEL);

    expect(surfaces.neutralGapToStep(Scheme.Light)).toBeLessThan(SAME_COLOUR);
    expect(surfaces.neutralGapToStep(Scheme.Dark)).toBeLessThan(HALF_LEVEL);
  });

  it('lets the layer show through the border of cards and lists and through no other neutral colour', () => {
    const surfaces = new ScaleSurfaces(SCALE_MODEL);

    expect(surfaces.neutralOpacity(Scheme.Light, NeutralKey.Border)).toBeLessThan(0.5);
    expect(surfaces.neutralOpacity(Scheme.Dark, NeutralKey.Border)).toBeLessThan(0.5);
    expect(surfaces.neutralOpacity(Scheme.Light, NeutralKey.FieldBorder)).toBe(1);
    expect(surfaces.neutralOpacity(Scheme.Dark, NeutralKey.StrongBorder)).toBe(1);
    expect(surfaces.neutralOpacity(Scheme.Dark, NeutralKey.Foreground)).toBe(1);
  });

  it('shows a soft fill on the page as step three and under the pointer as step four', () => {
    const surfaces = new ScaleSurfaces(SCALE_MODEL);

    expect(surfaces.softGapToSteps(Scheme.Light)).toBeLessThan(UNSEEN_LIGHT);
    expect(surfaces.softGapToSteps(Scheme.Dark)).toBeLessThan(UNSEEN_DARK);
  });

  it('keeps coloured text readable on a soft fill at rest, under the pointer and pressed, whatever the layer', () => {
    const surfaces = new ScaleSurfaces(SCALE_MODEL);
    const light = surfaces.textOnSofts(Scheme.Light);
    const dark = surfaces.textOnSofts(Scheme.Dark);

    expect(light.ratio).toBeGreaterThanOrEqual(ENOUGH_RATIO);
    expect(light.contrast).toBeGreaterThanOrEqual(ENOUGH_CONTRAST);
    expect(dark.ratio).toBeGreaterThanOrEqual(ENOUGH_RATIO);
    expect(dark.contrast).toBeGreaterThanOrEqual(ENOUGH_CONTRAST);
  });

  it('keeps coloured text readable on every bare layer', () => {
    const surfaces = new ScaleSurfaces(SCALE_MODEL);
    const light = surfaces.textOnLayers(Scheme.Light);
    const dark = surfaces.textOnLayers(Scheme.Dark);

    expect(light.ratio).toBeGreaterThanOrEqual(ENOUGH_RATIO);
    expect(light.contrast).toBeGreaterThanOrEqual(ENOUGH_CONTRAST);
    expect(dark.ratio).toBeGreaterThanOrEqual(ENOUGH_RATIO);
    expect(dark.contrast).toBeGreaterThanOrEqual(ENOUGH_CONTRAST);
  });
});
