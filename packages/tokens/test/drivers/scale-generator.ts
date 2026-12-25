import { max, mean, min } from 'lodash-es';
import { basesOf, generatedScale } from '../../scale/generator.ts';
import { chromaOf, distance, hexToOklab } from '../../scale/oklab.ts';
import { scaleOf } from '../../scale/predict.ts';
import { INK_STEP, SHIFTED_STEP, Scheme } from '../../scale/scale.types.ts';
import type { FittedStep, Oklab, ScaleModel, ScaleSteps } from '../../scale/scale.types.ts';
import { gamutBases, hueTurn } from '../support/gamut.ts';
import { RADIX_SAMPLES } from '../support/radix-samples.ts';
import { kitColours } from '../support/theme-source.ts';

interface Gap {
  readonly mean: number;
  readonly worst: number;
}

const SAMPLE_STEPS: readonly FittedStep[] = [1, 2, 3, 4, 5, 6, 7, 8, 11, 12];
const COMPARED_STEPS: readonly FittedStep[] = [1, 2, 3, 4, 5, 6, 7, 8, 12];
const DELTA_SCALE = 100;
const TINTED = 0.03;

const UNSEEN_BASES = basesOf({
  lightness: [0.42, 0.5, 0.58, 0.66, 0.74, 0.82, 0.88],
  chroma: [0.05, 0.09, 0.15, 0.2],
  hues: 24,
  offset: 7.5,
});

const gapOf = (distances: readonly number[]): Gap => ({
  mean: mean(distances) * DELTA_SCALE,
  worst: (max(distances) ?? Infinity) * DELTA_SCALE,
});

export class ScaleGenerator {
  private readonly model: ScaleModel;

  constructor(model: ScaleModel) {
    this.model = model;
  }

  get unseenBases(): number {
    return UNSEEN_BASES.length;
  }

  gapToRadix(scheme: Scheme): Gap {
    return gapOf(
      RADIX_SAMPLES[scheme].flatMap(({ base, steps }) => {
        const made = generatedScale(scheme, hexToOklab(base)).steps;

        return steps.split(' ').map((hex, at) => {
          const step = SAMPLE_STEPS[at];

          return step === undefined ? Infinity : distance(made[step], hexToOklab(hex));
        });
      }),
    );
  }

  formulaGapOfKit(scheme: Scheme): Gap {
    return this.formulaGap(scheme, kitColours(scheme));
  }

  formulaGapOfUnseen(scheme: Scheme): Gap {
    return this.formulaGap(scheme, UNSEEN_BASES);
  }

  hueTurnOfKit(scheme: Scheme): number {
    return this.widestTurn(scheme, kitColours(scheme));
  }

  hueTurnOfUnseen(scheme: Scheme): number {
    return this.widestTurn(scheme, UNSEEN_BASES);
  }

  palestTextOfKit(scheme: Scheme): number {
    return (
      min(
        kitColours(scheme).map(
          (base) => chromaOf(this.steps(scheme, base)[INK_STEP]) / chromaOf(base),
        ),
      ) ?? 0
    );
  }

  textPastHover(scheme: Scheme): number {
    return (
      min(
        [...gamutBases(), ...kitColours(scheme)].map((base) => {
          const steps = this.steps(scheme, base);

          return steps[SHIFTED_STEP].l - steps[INK_STEP].l;
        }),
      ) ?? 0
    );
  }

  private steps(scheme: Scheme, base: Oklab): ScaleSteps {
    return scaleOf(this.model, scheme, base);
  }

  private formulaGap(scheme: Scheme, bases: readonly Oklab[]): Gap {
    return gapOf(
      bases.flatMap((base) => {
        const steps = this.steps(scheme, base);
        const wanted = generatedScale(scheme, base).steps;

        return COMPARED_STEPS.map((step) => distance(steps[step], wanted[step]));
      }),
    );
  }

  private widestTurn(scheme: Scheme, bases: readonly Oklab[]): number {
    return (
      max(
        bases.flatMap((base) =>
          Object.values(this.steps(scheme, base)).map((colour) =>
            chromaOf(colour) > TINTED ? hueTurn(colour, base) : 0,
          ),
        ),
      ) ?? Infinity
    );
  }
}
