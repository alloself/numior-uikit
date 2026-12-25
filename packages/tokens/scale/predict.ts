import { clamp, mapValues, sumBy } from 'lodash-es';
import { inkOf } from './contrast.ts';
import { BLACK, WHITE, chromaOf } from './oklab.ts';
import {
  CHROMA_SCALE,
  FORMULA_STEPS,
  INK_FILL_STEP,
  INK_STEP,
  TURNED_STEP,
  MIDDLE_LIGHTNESS,
  PRESSED_STEP,
  PRESSED_TINT,
  Paper,
  SHIFTED_STEP,
  STATE_ROOM,
  SWITCH_GAIN,
  Scheme,
  TEXT_STEPS,
  TEXT_STEP_GAP,
  Term,
} from './scale.types.ts';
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
  StateColours,
  StepFormula,
  TermValues,
  TermWeights,
  TextStep,
} from './scale.types.ts';

export const TERMS: readonly Term[] = Object.values(Term);

export const MIX_SOURCES: readonly MixSource[] = [...FORMULA_STEPS, Paper.White, Paper.Black];

export const featuresOf = (base: Oklab, bounds: BaseBounds): BaseFeatures => {
  const chroma = Math.max(chromaOf(base), bounds.chromaFloor);
  const u = base.a / chroma;
  const v = base.b / chroma;
  const reach = Math.min(chroma * CHROMA_SCALE, 1);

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
      chroma: clamp(reach, bounds.chroma.min * CHROMA_SCALE, bounds.chroma.max * CHROMA_SCALE),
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

const roomOf = (lightness: number): number =>
  clamp(Math.min(lightness - STATE_ROOM.min, STATE_ROOM.max - lightness) * SWITCH_GAIN, 0, 1);

const turnOf = (lightness: number): number =>
  clamp((MIDDLE_LIGHTNESS - lightness) * SWITCH_GAIN, -1, 1);

const towardLabel = (lightness: number, turn: number): number =>
  lightness + (turn * TURNED_STEP.rise) / (lightness + TURNED_STEP.offset);

const blended = (share: number, regular: Oklab, labelled: Oklab): Oklab => ({
  l: labelled.l + share * (regular.l - labelled.l),
  a: labelled.a + share * (regular.a - labelled.a),
  b: labelled.b + share * (regular.b - labelled.b),
});

const tintOf = (lightness: number): number =>
  Math.min(PRESSED_TINT, (PRESSED_STEP * lightness) / Math.max(1 - lightness, 1 - STATE_ROOM.max));

const pressedColour = (scheme: Scheme, hover: Oklab): Oklab => {
  const tint = scheme === Scheme.Dark ? tintOf(hover.l) : 0;
  const kept = scheme === Scheme.Dark ? 1 - tint : 1 - PRESSED_STEP;

  return { l: hover.l * kept + tint, a: hover.a * kept, b: hover.b * kept };
};

const ownColour = (features: BaseFeatures, lightness: number): Oklab => ({
  l: lightness,
  a: (features.u * features.reach) / CHROMA_SCALE,
  b: (features.v * features.reach) / CHROMA_SCALE,
});

export const statesOf = (model: ScaleModel, scheme: Scheme, base: Oklab): StateColours => {
  const features = featuresOf(base, model.base);
  const regular = shiftedColour(model.schemes[scheme].shift, features);
  const room = roomOf(regular.l);
  const turn = turnOf(features.lightness);
  const lifted = towardLabel(features.lightness, turn);

  return {
    hover: blended(room, regular, ownColour(features, lifted)),
    pressed: blended(
      room,
      pressedColour(scheme, regular),
      ownColour(features, towardLabel(lifted, turn)),
    ),
  };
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

export const textCeilings = (hover: number): Readonly<Record<TextStep, number>> => ({
  11: Math.max(hover - TEXT_STEP_GAP, 0),
  12: Math.max(hover - 2 * TEXT_STEP_GAP, 0),
});

const inOrder = (sources: MixSources, scheme: Scheme, hover: Oklab): MixSources => {
  if (scheme === Scheme.Dark) {
    return sources;
  }

  const ceilings = textCeilings(hover.l);

  return TEXT_STEPS.reduce<MixSources>(
    (kept, step) => ({
      ...kept,
      [step]: { ...kept[step], l: Math.min(kept[step].l, ceilings[step]) },
    }),
    sources,
  );
};

const readable = (sources: MixSources, scheme: Scheme, mixDigits?: number): MixSources => ({
  ...sources,
  [INK_STEP]: inkOf(scheme, sources[INK_STEP], sources[INK_FILL_STEP], mixDigits),
});

export const ladderColour = (step: LadderStep, base: Oklab, origin: number): Oklab => ({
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

export const scaleOf = (
  model: ScaleModel,
  scheme: Scheme,
  base: Oklab,
  mixDigits?: number,
): ScaleSteps => {
  const { formulas, shift, mixes } = model.schemes[scheme];
  const features = featuresOf(base, model.base);

  const hover = shiftedColour(shift, features);

  const sources = readable(
    inOrder(sourcesOf(formulas, features), scheme, hover),
    scheme,
    mixDigits,
  );

  return {
    1: mixColour(mixes[1], sources),
    2: mixColour(mixes[2], sources),
    3: mixColour(mixes[3], sources),
    4: mixColour(mixes[4], sources),
    5: sources[5],
    6: mixColour(mixes[6], sources),
    7: mixColour(mixes[7], sources),
    8: sources[8],
    10: hover,
    11: sources[11],
    12: sources[12],
  };
};
