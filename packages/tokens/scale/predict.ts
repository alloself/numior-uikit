import { clamp, mapValues, sumBy } from 'lodash-es';
import { chromaOf } from './oklab.ts';
import { FORMULA_STEPS, Paper, SHIFTED_STEP, Scheme, TEXT_STEPS, Term } from './scale.types.ts';
import type {
  BaseBounds,
  BaseFeatures,
  LadderStep,
  MixShares,
  MixSource,
  MixSources,
  Oklab,
  ScaleModel,
  ScaleSteps,
  SchemeFormulas,
  StepFormula,
  TermValues,
  TermWeights,
} from './scale.types.ts';

export const TERMS: readonly Term[] = Object.values(Term);

export const MIX_SOURCES: readonly MixSource[] = [...FORMULA_STEPS, Paper.White, Paper.Black];

const WHITE: Oklab = { l: 1, a: 0, b: 0 };

const BLACK: Oklab = { l: 0, a: 0, b: 0 };

export const featuresOf = (base: Oklab, bounds: BaseBounds): BaseFeatures => {
  const chroma = Math.max(chromaOf(base), bounds.chromaFloor);
  const u = base.a / chroma;
  const v = base.b / chroma;
  const reach = chroma * 2;

  return {
    lightness: base.l,
    reach,
    u,
    v,
    terms: {
      one: 1,
      cos1: u,
      sin1: v,
      cos2: u * u - v * v,
      sin2: 2 * u * v,
      cos3: u * u * u - 3 * u * v * v,
      sin3: 3 * u * u * v - v * v * v,
      light: clamp(base.l, bounds.lightness.min, bounds.lightness.max),
      chroma: clamp(reach, bounds.chroma.min * 2, bounds.chroma.max * 2),
    },
  };
};

const weigh = (weights: TermWeights, terms: TermValues): number =>
  sumBy(TERMS, (term) => (weights[term] ?? 0) * terms[term]);

const formulaColour = (formula: StepFormula, features: BaseFeatures): Oklab => {
  const along = weigh(formula.along, features.terms);
  const across = weigh(formula.across, features.terms);

  return {
    l: weigh(formula.lightness, features.terms),
    a: features.reach * (along * features.u - across * features.v),
    b: features.reach * (across * features.u + along * features.v),
  };
};

const shiftedColour = (formula: StepFormula, features: BaseFeatures): Oklab => {
  const colour = formulaColour(formula, features);

  return { ...colour, l: clamp(features.lightness + colour.l, 0, 1) };
};

const mixColour = (shares: MixShares, sources: MixSources): Oklab => {
  const total = sumBy(MIX_SOURCES, (source) => shares[source] ?? 0);

  return {
    l: sumBy(MIX_SOURCES, (source) => (shares[source] ?? 0) * sources[source].l) / total,
    a: sumBy(MIX_SOURCES, (source) => (shares[source] ?? 0) * sources[source].a) / total,
    b: sumBy(MIX_SOURCES, (source) => (shares[source] ?? 0) * sources[source].b) / total,
  };
};

export const sourcesOf = (formulas: SchemeFormulas, features: BaseFeatures): MixSources => ({
  5: formulaColour(formulas[5], features),
  8: formulaColour(formulas[8], features),
  11: formulaColour(formulas[11], features),
  12: formulaColour(formulas[12], features),
  white: WHITE,
  black: BLACK,
});

const published = (sources: MixSources, scheme: Scheme, features: BaseFeatures): MixSources => {
  if (scheme === Scheme.Dark) {
    return sources;
  }

  return TEXT_STEPS.reduce<MixSources>(
    (capped, step) => ({
      ...capped,
      [step]: { ...capped[step], l: Math.min(capped[step].l, features.lightness) },
    }),
    sources,
  );
};

const ladderColour = (step: LadderStep, base: Oklab, origin: number): Oklab => ({
  l: clamp(origin + step.lightness, 0, 1),
  a: step.along * base.a - step.across * base.b,
  b: step.across * base.a + step.along * base.b,
});

export const greyScaleOf = (model: ScaleModel, scheme: Scheme, base: Oklab): ScaleSteps => {
  const ladder = model.grey[scheme];

  return {
    ...mapValues(ladder, (step) => ladderColour(step, base, 0)),
    [SHIFTED_STEP]: ladderColour(ladder[SHIFTED_STEP], base, base.l),
  };
};

export const scaleOf = (model: ScaleModel, scheme: Scheme, base: Oklab): ScaleSteps => {
  const { formulas, shift, mixes } = model.schemes[scheme];
  const features = featuresOf(base, model.base);
  const sources = published(sourcesOf(formulas, features), scheme, features);

  return {
    1: mixColour(mixes[1], sources),
    2: mixColour(mixes[2], sources),
    3: mixColour(mixes[3], sources),
    4: mixColour(mixes[4], sources),
    5: sources[5],
    6: mixColour(mixes[6], sources),
    7: mixColour(mixes[7], sources),
    8: sources[8],
    10: shiftedColour(shift, features),
    11: sources[11],
    12: sources[12],
  };
};
