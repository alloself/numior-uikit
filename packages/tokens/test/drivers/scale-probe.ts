import { isNumber, isObject, max, mean, min, sumBy } from 'lodash-es';
import { fitModel } from '../../scale/fit.ts';
import { chromaOf, distance } from '../../scale/oklab.ts';
import { scaleOf } from '../../scale/predict.ts';
import { radixReference } from '../../scale/reference.ts';
import { FORMULA_STEPS, MIXED_STEPS, Scheme } from '../../scale/scale.types.ts';
import type {
  FittedStep,
  Oklab,
  Reference,
  ScaleModel,
  ScaleSteps,
} from '../../scale/scale.types.ts';
import { gamutBases, greyBases, hueTurn } from '../support/gamut.ts';

interface Closeness {
  readonly mean: number;
  readonly worst: number;
}

const STEPS: readonly FittedStep[] = [...MIXED_STEPS, ...FORMULA_STEPS];
const LADDER: readonly FittedStep[] = [1, 2, 3, 4, 5, 6, 7, 8];
const DELTA_SCALE = 100;
const TINTED = 0.03;

const numbersOf = (value: unknown, path: string): [string, number][] => {
  if (isNumber(value)) {
    return [[path, value]];
  }

  if (!isObject(value)) {
    return [];
  }

  return Object.entries(value).flatMap(([key, inner]) => numbersOf(inner, `${path}/${key}`));
};

const inOrder = (steps: ScaleSteps, scheme: Scheme): boolean =>
  LADDER.every((step, index) => {
    const before = LADDER[index - 1];

    if (before === undefined) {
      return true;
    }

    return scheme === Scheme.Light
      ? steps[step].l < steps[before].l
      : steps[step].l > steps[before].l;
  });

export class ScaleProbe {
  private readonly model: ScaleModel;

  private readonly reference: Reference;

  constructor(model: ScaleModel) {
    this.model = model;
    this.reference = radixReference();
  }

  get scaleNames(): string[] {
    return this.reference.light.map((scale) => scale.name);
  }

  closeness(scheme: Scheme): Closeness {
    const gaps = this.reference[scheme].flatMap((scale) => {
      const made = scaleOf(this.model, scheme, scale.base);

      return STEPS.map((step) => distance(made[step], scale.steps[step]) * DELTA_SCALE);
    });

    return { mean: mean(gaps), worst: max(gaps) ?? 0 };
  }

  driftFromFit(): number {
    const fitted = new Map(numbersOf(fitModel(this.reference), ''));
    const held = numbersOf(this.model, '');

    if (fitted.size !== held.length) {
      return Infinity;
    }

    return max(held.map(([path, value]) => Math.abs(value - (fitted.get(path) ?? Infinity)))) ?? 0;
  }

  basesOutOfOrder(scheme: Scheme): number {
    return sumBy(gamutBases(), (base) =>
      inOrder(scaleOf(this.model, scheme, base), scheme) ? 0 : 1,
    );
  }

  lightnessRange(scheme: Scheme): [number, number] {
    const values = this.gamutColours(scheme).map((colour) => colour.l);

    return [min(values) ?? 0, max(values) ?? 0];
  }

  largestHueTurn(scheme: Scheme): number {
    return (
      max(
        gamutBases().flatMap((base) =>
          Object.values(scaleOf(this.model, scheme, base)).map((colour) =>
            chromaOf(colour) > TINTED ? hueTurn(colour, base) : 0,
          ),
        ),
      ) ?? 0
    );
  }

  greyChroma(scheme: Scheme): number {
    return (
      max(
        greyBases().flatMap((base) =>
          Object.values(scaleOf(this.model, scheme, base)).map(chromaOf),
        ),
      ) ?? 0
    );
  }

  private gamutColours(scheme: Scheme): Oklab[] {
    return gamutBases().flatMap((base) => Object.values(scaleOf(this.model, scheme, base)));
  }
}
