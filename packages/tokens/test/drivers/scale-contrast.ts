import { max, sumBy } from 'lodash-es';
import { inkOf } from '../../scale/contrast.ts';
import { distance, fromOklch } from '../../scale/oklab.ts';
import { featuresOf, greyScaleOf, scaleOf, sourcesOf, textCeilings } from '../../scale/predict.ts';
import { radixGreyReference } from '../../scale/reference.ts';
import { INK_FILL_STEP, INK_STEP, SHIFTED_STEP, Scheme } from '../../scale/scale.types.ts';
import type { FittedStep, Oklab, ScaleModel, ScaleSteps } from '../../scale/scale.types.ts';
import { gamutBases, tintedGreys } from '../support/gamut.ts';
import { contrastOn, lowestContrast } from '../support/text-contrast.ts';
import type { TextContrast } from '../support/text-contrast.ts';
import { kitColours, kitGrey } from '../support/theme-source.ts';

const TEXT_FILLS: readonly FittedStep[] = [1, 2, 3, 4, 5];
const STRONG_STEP = 12;

const EDGE_BASES: readonly Oklab[] = [
  fromOklch(0, 0, 0),
  fromOklch(0.08, 0.04, 265),
  fromOklch(0.18, 0.09, 25),
  fromOklch(0.97, 0.03, 100),
  fromOklch(1, 0, 0),
];

const readabilityOf = (steps: ScaleSteps, text: Oklab): TextContrast =>
  contrastOn(
    text,
    TEXT_FILLS.map((fill) => steps[fill]),
  );

export class ScaleContrast {
  private readonly model: ScaleModel;

  private readonly mixDigits: number | undefined;

  constructor(model: ScaleModel, mixDigits?: number) {
    this.model = model;
    this.mixDigits = mixDigits;
  }

  text(scheme: Scheme): TextContrast {
    return this.lowestOn(scheme, INK_STEP);
  }

  strongText(scheme: Scheme): TextContrast {
    return this.lowestOn(scheme, STRONG_STEP);
  }

  greyText(scheme: Scheme): TextContrast {
    const greys = [
      kitGrey(),
      ...radixGreyReference()[scheme].map(({ base }) => base),
      ...tintedGreys(),
    ];

    return lowestContrast(
      greys.map((base) => {
        const steps = greyScaleOf(this.model, scheme, base);

        return readabilityOf(steps, steps[INK_STEP]);
      }),
    );
  }

  lowestTextOf(scheme: Scheme, bases: readonly Oklab[]): TextContrast {
    return lowestContrast(bases.map((base) => this.textOf(scheme, base)));
  }

  textOf(scheme: Scheme, base: Oklab): TextContrast {
    const steps = this.steps(scheme, base);

    return readabilityOf(steps, steps[INK_STEP]);
  }

  textLightness(scheme: Scheme, base: Oklab): { readonly text: number; readonly strong: number } {
    const steps = this.steps(scheme, base);

    return { text: steps[INK_STEP].l, strong: steps[STRONG_STEP].l };
  }

  basesWithSpare(scheme: Scheme, spare: number, enough: TextContrast): number {
    const back = scheme === Scheme.Light ? spare : -spare;

    return sumBy(gamutBases(), (base) => {
      const steps = this.steps(scheme, base);
      const text = steps[INK_STEP];

      if (text.l === this.plainLightness(scheme, base)) {
        return 0;
      }

      const { ratio, contrast } = readabilityOf(steps, { ...text, l: text.l + back });

      return ratio >= enough.ratio && contrast >= enough.contrast ? 1 : 0;
    });
  }

  secondPassShift(scheme: Scheme): number {
    return (
      max(
        kitColours(scheme).map((base) => {
          const steps = this.steps(scheme, base);

          return distance(inkOf(scheme, steps[INK_STEP], steps[INK_FILL_STEP]), steps[INK_STEP]);
        }),
      ) ?? Infinity
    );
  }

  moved(scheme: Scheme, text: Oklab, fill: Oklab): Oklab {
    return inkOf(scheme, text, fill, this.mixDigits);
  }

  private steps(scheme: Scheme, base: Oklab): ScaleSteps {
    return scaleOf(this.model, scheme, base, this.mixDigits);
  }

  private plainLightness(scheme: Scheme, base: Oklab): number {
    const { formulas } = this.model.schemes[scheme];
    const { l } = sourcesOf(formulas, featuresOf(base, this.model.base))[INK_STEP];

    const hover = this.steps(scheme, base)[SHIFTED_STEP];

    return scheme === Scheme.Light ? Math.min(l, textCeilings(hover.l)[INK_STEP]) : l;
  }

  private lowestOn(scheme: Scheme, text: FittedStep): TextContrast {
    return lowestContrast(
      [...gamutBases(), ...EDGE_BASES, ...kitColours(scheme)].map((base) => {
        const steps = this.steps(scheme, base);

        return readabilityOf(steps, steps[text]);
      }),
    );
  }
}
