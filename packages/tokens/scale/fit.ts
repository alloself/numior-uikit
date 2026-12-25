import { ceil, floor, max, mean, min, minBy, range, round, sortBy, sumBy } from 'lodash-es';
import { inkOf } from './contrast.ts';
import { chromaOf } from './oklab.ts';
import { MIX_SOURCES, TERMS, featuresOf, ladderColour, sourcesOf } from './predict.ts';
import { Channel, INK_FILL_STEP, INK_STEP, SHIFTED_STEP, Scheme, Term } from './scale.types.ts';
import type {
  BaseBounds,
  BaseFeatures,
  FittedStep,
  GreyLadder,
  LadderStep,
  MixObservation,
  MixPart,
  MixShares,
  MixedStep,
  Observation,
  Oklab,
  PolynomialStep,
  Range,
  Reference,
  ReferenceScale,
  ScaleModel,
  SchemeModel,
  StepFormula,
  TermWeights,
} from './scale.types.ts';
import { convexShares, leastSquares } from './solve.ts';

const CHROMA_FLOOR = 0.02;
const RIDGE = 1e-4;
const WEAK_TERM = 0.005;
const MIX_PARTS = 3;
const SMALL_SHARE = 0.002;
const DIGITS = 4;
const GREY_TINT = 0.05;
const GREY_HUES = 24;
const GENERATED_WEIGHT = 0.6;

const rangeOf = (values: readonly number[]): Range => ({
  min: round(min(values) ?? 0, DIGITS),
  max: round(max(values) ?? 0, DIGITS),
});

const boundsOf = (scales: readonly ReferenceScale[]): BaseBounds => ({
  chromaFloor: CHROMA_FLOOR,
  lightness: rangeOf(scales.map((scale) => scale.base.l)),
  chroma: rangeOf(scales.map((scale) => chromaOf(scale.base))),
});

const targetOf = (
  channel: Channel,
  scale: ReferenceScale,
  features: BaseFeatures,
  step: PolynomialStep,
): number => {
  const colour = scale.steps[step];

  switch (channel) {
    case Channel.Lightness:
      return step === SHIFTED_STEP ? colour.l - features.lightness : colour.l;
    case Channel.Along:
      return (colour.a * features.u + colour.b * features.v) / features.reach;
    case Channel.Across:
      return (colour.b * features.u - colour.a * features.v) / features.reach;
  }
};

const solveTerms = (
  channel: Channel,
  step: PolynomialStep,
  terms: readonly Term[],
  observations: readonly Observation[],
): TermWeights => {
  const solution = leastSquares(
    observations.map(({ scale, features, weight }) => ({
      row: terms.map((term) => features.terms[term]),
      target: targetOf(channel, scale, features, step),
      weight: weight * (channel === Channel.Lightness ? 1 : features.reach / 2),
    })),
    terms.length,
    RIDGE,
  );

  return terms.reduce<TermWeights>(
    (weights, term, index) => ({ ...weights, [term]: solution[index] ?? 0 }),
    {},
  );
};

const spanOf = (
  channel: Channel,
  term: Term,
  weight: number,
  observations: readonly Observation[],
  widest: number,
): number => {
  if (term === Term.One) {
    return channel === Channel.Across ? Math.abs(weight) * widest : Infinity;
  }

  const moves = observations.map(({ features }) => features.terms[term] * weight);

  return ((max(moves) ?? 0) - (min(moves) ?? 0)) * (channel === Channel.Lightness ? 1 : widest);
};

const tidy = (weights: TermWeights): TermWeights =>
  TERMS.reduce<TermWeights>((kept, term) => {
    const value = round(weights[term] ?? 0, DIGITS);

    return value === 0 ? kept : { ...kept, [term]: value };
  }, {});

const fitChannel = (
  channel: Channel,
  step: PolynomialStep,
  observations: readonly Observation[],
  widest: number,
): TermWeights => {
  let terms = TERMS;
  let weights = solveTerms(channel, step, terms, observations);

  for (let pass = 0; pass < TERMS.length; pass += 1) {
    const held = weights;

    const weakest = minBy(terms, (term) =>
      spanOf(channel, term, held[term] ?? 0, observations, widest),
    );

    const settled =
      weakest === undefined ||
      spanOf(channel, weakest, held[weakest] ?? 0, observations, widest) >= WEAK_TERM;

    if (settled) {
      break;
    }

    terms = terms.filter((term) => term !== weakest);
    weights = solveTerms(channel, step, terms, observations);
  }

  return tidy(weights);
};

const fitFormula = (
  step: PolynomialStep,
  observations: readonly Observation[],
  widest: number,
): StepFormula => ({
  lightness: fitChannel(Channel.Lightness, step, observations, widest),
  along: fitChannel(Channel.Along, step, observations, widest),
  across: fitChannel(Channel.Across, step, observations, widest),
});

const columnOf = (part: MixPart, observations: readonly MixObservation[]): number[] =>
  observations.flatMap(({ sources }) => {
    const colour = sources[part.source];

    return [colour.l, colour.a, colour.b];
  });

const sharesOf = (
  parts: readonly MixPart[],
  observations: readonly MixObservation[],
  target: readonly number[],
): MixPart[] => {
  const shares = convexShares(
    parts.map((part) => columnOf(part, observations)),
    target,
  );

  return parts.map((part, index) => ({ source: part.source, share: shares[index] ?? 0 }));
};

const fitMix = (step: MixedStep, observations: readonly MixObservation[]): MixShares => {
  const target = observations.flatMap(({ scale }) => {
    const colour = scale.steps[step];

    return [colour.l, colour.a, colour.b];
  });

  const every = MIX_SOURCES.map((source) => ({ source, share: 0 }));

  const strongest = sortBy(sharesOf(every, observations, target), (part) => -part.share).slice(
    0,
    MIX_PARTS,
  );

  const fitted = sharesOf(strongest, observations, target);

  return MIX_SOURCES.reduce<MixShares>((kept, source) => {
    const share = fitted.find((part) => part.source === source)?.share ?? 0;

    return share > SMALL_SHARE ? { ...kept, [source]: round(share, DIGITS) } : kept;
  }, {});
};

const observationsOf = (
  scales: readonly ReferenceScale[],
  bounds: BaseBounds,
  weight: number,
): Observation[] =>
  scales.map((scale) => ({ scale, weight, features: featuresOf(scale.base, bounds) }));

const fitScheme = (
  published: readonly ReferenceScale[],
  generated: readonly ReferenceScale[],
  bounds: BaseBounds,
): SchemeModel => {
  const own = observationsOf(published, bounds, 1);
  const all = [...own, ...observationsOf(generated, bounds, GENERATED_WEIGHT)];
  const widest = max(own.map(({ features }) => features.reach)) ?? 0;

  const formulas = {
    5: fitFormula(5, all, widest),
    8: fitFormula(8, all, widest),
    11: fitFormula(11, all, widest),
    12: fitFormula(12, all, widest),
  };

  const mixed = own.map(({ scale, features }) => ({
    scale,
    sources: sourcesOf(formulas, features),
  }));

  return {
    formulas,
    shift: fitFormula(SHIFTED_STEP, own, widest),
    mixes: {
      1: fitMix(1, mixed),
      2: fitMix(2, mixed),
      3: fitMix(3, mixed),
      4: fitMix(4, mixed),
      6: fitMix(6, mixed),
      7: fitMix(7, mixed),
    },
  };
};

const fitLadderStep = (step: FittedStep, scales: readonly ReferenceScale[]): LadderStep => {
  const tint = sumBy(scales, ({ base }) => base.a * base.a + base.b * base.b);

  return {
    lightness: round(
      mean(
        scales.map(({ base, steps }) =>
          step === SHIFTED_STEP ? steps[step].l - base.l : steps[step].l,
        ),
      ),
      DIGITS,
    ),
    along: round(
      sumBy(scales, ({ base, steps }) => steps[step].a * base.a + steps[step].b * base.b) / tint,
      DIGITS,
    ),
    across: round(
      sumBy(scales, ({ base, steps }) => steps[step].b * base.a - steps[step].a * base.b) / tint,
      DIGITS,
    ),
  };
};

const fitLadder = (scales: readonly ReferenceScale[]): GreyLadder => ({
  1: fitLadderStep(1, scales),
  2: fitLadderStep(2, scales),
  3: fitLadderStep(3, scales),
  4: fitLadderStep(4, scales),
  5: fitLadderStep(5, scales),
  6: fitLadderStep(6, scales),
  7: fitLadderStep(7, scales),
  8: fitLadderStep(8, scales),
  10: fitLadderStep(10, scales),
  11: fitLadderStep(11, scales),
  12: fitLadderStep(12, scales),
});

const tintedGreys = (): Oklab[] =>
  range(GREY_HUES).map((at) => {
    const hue = (at / GREY_HUES) * 2 * Math.PI;

    return { l: 0.5, a: GREY_TINT * Math.cos(hue), b: GREY_TINT * Math.sin(hue) };
  });

const readableLadder = (scheme: Scheme, ladder: GreyLadder): GreyLadder => {
  const rung = ladder[INK_STEP];

  const readable = tintedGreys().map((grey) => {
    const text = ladderColour(rung, grey, 0);
    const fill = ladderColour(ladder[INK_FILL_STEP], grey, 0);

    return inkOf(scheme, text, fill).l;
  });

  const lightness =
    scheme === Scheme.Light
      ? floor(min(readable) ?? rung.lightness, DIGITS)
      : ceil(max(readable) ?? rung.lightness, DIGITS);

  return { ...ladder, [INK_STEP]: { ...rung, lightness } };
};

export const fitModel = (
  reference: Reference,
  generated: Reference,
  greys: Reference,
): ScaleModel => {
  const base = boundsOf([...reference.light, ...reference.dark]);

  return {
    base,
    schemes: {
      light: fitScheme(reference.light, generated.light, base),
      dark: fitScheme(reference.dark, generated.dark, base),
    },
    grey: {
      light: readableLadder(Scheme.Light, fitLadder(greys.light)),
      dark: readableLadder(Scheme.Dark, fitLadder(greys.dark)),
    },
  };
};
