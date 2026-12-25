import { sortBy } from 'lodash-es';
import { alphaIn } from './alpha-css.ts';
import { chain, numeral, product, read, stepProperty } from './css-text.ts';
import {
  FORMULA_STEPS,
  GREY,
  MIXED_STEPS,
  NEUTRAL_STEPS,
  NeutralKey,
  SHIFTED_STEP,
  Scheme,
} from './scale.types.ts';
import type { Declaration, FittedStep, LadderStep, ScaleModel } from './scale.types.ts';

const FITTED: readonly FittedStep[] = [...MIXED_STEPS, ...FORMULA_STEPS, SHIFTED_STEP];
const STEPS = sortBy(FITTED);

const NEUTRALS: readonly NeutralKey[] = Object.values(NeutralKey);

const stepValue = (rung: LadderStep, step: FittedStep): string => {
  const a = chain([product(rung.along, 'a'), product(-rung.across, 'b')]);
  const b = chain([product(rung.across, 'a'), product(rung.along, 'b')]);

  const lightness =
    step === SHIFTED_STEP ? `clamp(0, l + ${numeral(rung.lightness)}, 1)` : numeral(rung.lightness);

  return `oklab(from var(--color-${GREY}) ${lightness} calc(${a}) calc(${b}))`;
};

const neutralValue = (model: ScaleModel, scheme: Scheme, key: NeutralKey): string => {
  const step = NEUTRAL_STEPS[key];
  const solid = stepValue(model.grey[scheme][step], step);

  return key === NeutralKey.Border ? alphaIn(scheme, solid) : solid;
};

export const neutralProperty = (scheme: Scheme, key: NeutralKey): string =>
  `--nui-${scheme}-${GREY}-${key === NeutralKey.Border ? 'a' : ''}${NEUTRAL_STEPS[key]}`;

export const greySteps = (model: ScaleModel, scheme: Scheme): Declaration[] =>
  STEPS.map((step) => ({
    name: stepProperty(GREY, step),
    value: stepValue(model.grey[scheme][step], step),
  }));

export const neutralColours = (model: ScaleModel): Declaration[] =>
  Object.values(Scheme).flatMap((scheme) =>
    NEUTRALS.map((key) => ({
      name: neutralProperty(scheme, key),
      value: neutralValue(model, scheme, key),
    })),
  );

export const neutralKeys = (): Declaration[] =>
  NEUTRALS.map((key) => ({
    name: `--color-${key}`,
    value: `light-dark(${read(neutralProperty(Scheme.Light, key))}, ${read(neutralProperty(Scheme.Dark, key))})`,
  }));
