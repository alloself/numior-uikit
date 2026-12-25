import { describe, expect, it } from 'vite-plus/test';
import { SCALE_MODEL } from '../scale/model.ts';
import { ScaleGenerator } from './drivers/scale-generator.ts';

const RADIX_GAP = { mean: 0.7, worst: 2.5 };
const KIT_GAPS = { light: { mean: 1.35, worst: 10 }, dark: { mean: 1.2, worst: 3.5 } };
const UNSEEN_GAPS = { light: { mean: 1.35, worst: 10 }, dark: { mean: 1.6, worst: 10.5 } };
const KIT_TURNS = { light: 7.5, dark: 8 };
const UNSEEN_TURNS = { light: 8, dark: 10 };
const TEXT_CHROMA = 0.85;
const TEXT_GAP = 0.03;
const ROUNDING = 1e-9;

describe('scales for colours outside the published Radix ones', () => {
  it('builds the scales the generator of Radix builds', () => {
    const generator = new ScaleGenerator(SCALE_MODEL);

    for (const scheme of ['light', 'dark'] as const) {
      const { mean, worst } = generator.gapToRadix(scheme);

      expect(mean).toBeLessThan(RADIX_GAP.mean);
      expect(worst).toBeLessThan(RADIX_GAP.worst);
    }
  });

  it('keeps the formula near the generator on the kit colours and on colours the fit never saw', () => {
    const generator = new ScaleGenerator(SCALE_MODEL);

    expect(generator.unseenBases).toBeGreaterThan(400);

    for (const scheme of ['light', 'dark'] as const) {
      const kit = generator.formulaGapOfKit(scheme);
      const unseen = generator.formulaGapOfUnseen(scheme);

      expect(kit.mean).toBeLessThan(KIT_GAPS[scheme].mean);
      expect(kit.worst).toBeLessThan(KIT_GAPS[scheme].worst);
      expect(unseen.mean).toBeLessThan(UNSEEN_GAPS[scheme].mean);
      expect(unseen.worst).toBeLessThan(UNSEEN_GAPS[scheme].worst);
    }
  });

  it('holds the hue of the base colour on every tinted step', () => {
    const generator = new ScaleGenerator(SCALE_MODEL);

    for (const scheme of ['light', 'dark'] as const) {
      expect(generator.hueTurnOfKit(scheme)).toBeLessThan(KIT_TURNS[scheme]);
      expect(generator.hueTurnOfUnseen(scheme)).toBeLessThan(UNSEEN_TURNS[scheme]);
    }
  });

  it('keeps most of the saturation of a fill in the coloured text of the kit', () => {
    const generator = new ScaleGenerator(SCALE_MODEL);

    expect(generator.palestTextOfKit('light')).toBeGreaterThan(TEXT_CHROMA);
    expect(generator.palestTextOfKit('dark')).toBeGreaterThan(TEXT_CHROMA);
  });

  it('puts light-scheme text past the hovered fill for every base colour of the gamut', () => {
    const generator = new ScaleGenerator(SCALE_MODEL);

    expect(generator.textPastHover('light')).toBeGreaterThan(TEXT_GAP - ROUNDING);
  });
});
