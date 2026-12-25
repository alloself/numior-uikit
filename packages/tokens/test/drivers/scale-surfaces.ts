import { max } from 'lodash-es';
import { overPaper } from '../../scale/alpha.ts';
import { scaleSheet } from '../../scale/css.ts';
import { solidOf } from '../../scale/css-text.ts';
import { neutralProperty } from '../../scale/grey-css.ts';
import { distance, fromOklch, oklabToSrgb, srgbToOklab } from '../../scale/oklab.ts';
import { greyScaleOf, scaleOf } from '../../scale/predict.ts';
import {
  ALPHA_PAPER,
  INK_STEP,
  NEUTRAL_STEPS,
  NeutralKey,
  SOFT_STEP,
  Scheme,
  SoftState,
  Tone,
} from '../../scale/scale.types.ts';
import type { Oklab, ScaleModel, ScaleSheet } from '../../scale/scale.types.ts';
import { readColour } from '../support/css-colour.ts';
import type { CssColour } from '../support/css-colour.ts';
import { sampleBases } from '../support/gamut.ts';
import { contrastOn, lowestContrast } from '../support/text-contrast.ts';
import type { TextContrast } from '../support/text-contrast.ts';
import {
  baseThemeKeys,
  computedThemeKeys,
  kitColours,
  kitGrey,
  missingKeys,
} from '../support/theme-source.ts';

const SAMPLE_EVERY = 7;
const LAYER_KEYS = ['surface', 'surface-muted', 'surface-elevated', 'surface-overlay'] as const;
const LAYER_READ = 'var(--color-layer, var(--color-surface))';
const FLOOR_KEY = '--soft-min-lightness';
const OKLCH = /oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/g;
const NEUTRALS: readonly NeutralKey[] = Object.values(NeutralKey);
const SOFT_STATES: readonly SoftState[] = Object.values(SoftState);

const PLAIN_SOFTS = [
  { state: SoftState.Rest, step: 3 },
  { state: SoftState.Hover, step: 4 },
] as const;

export class ScaleSurfaces {
  private readonly model: ScaleModel;

  private readonly sheet: ScaleSheet;

  private readonly base = baseThemeKeys();

  private readonly computed = computedThemeKeys();

  constructor(model: ScaleModel) {
    this.model = model;
    this.sheet = scaleSheet(model);
  }

  get softKeysToWrite(): string[] {
    return missingKeys(this.computed, this.sheet.softs);
  }

  get neutralKeysToWrite(): string[] {
    return missingKeys(this.base, this.sheet.neutralKeys);
  }

  neutralGapToStep(scheme: Scheme): number {
    const steps = greyScaleOf(this.model, scheme, kitGrey());

    return (
      max(
        NEUTRALS.map((key) => distance(this.shownNeutral(scheme, key), steps[NEUTRAL_STEPS[key]])),
      ) ?? Infinity
    );
  }

  neutralOpacity(scheme: Scheme, key: NeutralKey): number {
    return this.neutral(scheme, key).alpha;
  }

  softGapToSteps(scheme: Scheme): number {
    const [page] = this.layers(scheme);

    if (page === undefined) {
      return Infinity;
    }

    return (
      max(
        kitColours(scheme).flatMap((base) => {
          const steps = scaleOf(this.model, scheme, base);

          return PLAIN_SOFTS.map(({ state, step }) =>
            distance(this.soft(scheme, state, steps[SOFT_STEP], page), steps[step]),
          );
        }),
      ) ?? Infinity
    );
  }

  textOnSofts(scheme: Scheme): TextContrast {
    const layers = this.layers(scheme);

    return this.lowestText(scheme, (step) =>
      layers.flatMap((layer) => SOFT_STATES.map((state) => this.soft(scheme, state, step, layer))),
    );
  }

  textOnLayers(scheme: Scheme): TextContrast {
    const layers = this.layers(scheme);

    return this.lowestText(scheme, () => layers);
  }

  private lowestText(scheme: Scheme, fillsOf: (softStep: Oklab) => Oklab[]): TextContrast {
    return lowestContrast(
      [...sampleBases(SAMPLE_EVERY), ...kitColours(scheme)].map((base) => {
        const steps = scaleOf(this.model, scheme, base);

        return contrastOn(steps[INK_STEP], fillsOf(steps[SOFT_STEP]));
      }),
    );
  }

  private layers(scheme: Scheme): Oklab[] {
    return LAYER_KEYS.map((key) => {
      const pair = Array.from(
        (this.base.get(`--color-${key}`) ?? '').matchAll(OKLCH),
        ([, lightness, chroma, hue]) => fromOklch(Number(lightness), Number(chroma), Number(hue)),
      );

      const layer = scheme === Scheme.Light ? pair[0] : pair[1];

      if (layer === undefined) {
        throw new Error(`The theme has no ${scheme} colour for ${key}`);
      }

      return layer;
    });
  }

  private soft(scheme: Scheme, state: SoftState, step: Oklab, layer: Oklab): Oklab {
    const key = `--color-${Tone.Primary}-${state}`;

    const text = (this.sheet.softs.find(({ name }) => name === key)?.value ?? '')
      .replace(solidOf(Tone.Primary, SOFT_STEP), 'var(--step)')
      .replace(LAYER_READ, 'var(--layer)')
      .replace(`var(${FLOOR_KEY})`, this.base.get(FLOOR_KEY) ?? '');

    return readColour(text, {
      lookup: (name) => ({ ...(name === '--step' ? step : layer), alpha: 1 }),
      dark: scheme === Scheme.Dark,
    });
  }

  private neutral(scheme: Scheme, key: NeutralKey): CssColour {
    const name = neutralProperty(scheme, key);
    const text = this.sheet.neutrals.find((declaration) => declaration.name === name)?.value ?? '';

    return readColour(text, {
      lookup: () => ({ ...kitGrey(), alpha: 1 }),
      dark: scheme === Scheme.Dark,
    });
  }

  private shownNeutral(scheme: Scheme, key: NeutralKey): Oklab {
    const colour = this.neutral(scheme, key);

    return srgbToOklab(
      overPaper({ ...oklabToSrgb(colour), alpha: colour.alpha }, ALPHA_PAPER[scheme]),
    );
  }
}
