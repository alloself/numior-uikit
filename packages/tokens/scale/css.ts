import { round, sortBy } from 'lodash-es';
import { MIX_SOURCES } from './predict.ts';
import type {
  BaseBounds,
  FittedStep,
  MixPart,
  MixShares,
  MixSource,
  ScaleModel,
  ScaleNames,
  Scheme,
  StepFormula,
  TermWeights,
} from './scale.types.ts';

const DIGITS = 4;
const PERCENT_DIGITS = 3;
const FLOOR_DIGITS = 8;

const numeral = (value: number): string => String(round(value, DIGITS));

const product = (weight: number, factor: string): string => {
  if (round(weight, DIGITS) === 0) {
    return '';
  }

  return factor === '' ? numeral(weight) : `${numeral(weight)} * ${factor}`;
};

const chain = (parts: readonly string[]): string => parts.filter((part) => part !== '').join(' + ');

const nested = (factor: string, inner: string): string =>
  inner === '' ? '' : `${factor} * (${inner})`;

const polynomial = (weights: TermWeights, chromaTerm: string): string => {
  const {
    one = 0,
    cos1 = 0,
    sin1 = 0,
    cos2 = 0,
    sin2 = 0,
    cos3 = 0,
    sin3 = 0,
    light = 0,
    chroma = 0,
  } = weights;

  const sinCube = chain([product(-cos2, ''), product(-sin3, 'b')]);
  const sinPart = chain([product(sin1, ''), nested('b', sinCube)]);
  const cross = chain([product(2 * sin2, ''), product(-3 * cos3, 'b')]);
  const cosLine = chain([product(cos1, ''), nested('b', cross)]);
  const cosSquare = chain([product(cos2, ''), product(3 * sin3, 'b'), product(cos3, 'a')]);
  const cosPart = chain([cosLine, nested('a', cosSquare)]);

  const text = chain([
    product(one, ''),
    nested('b', sinPart),
    nested('a', cosPart),
    product(light, 'alpha'),
    product(chroma, chromaTerm),
  ]);

  return text === '' ? '0' : text;
};

export const dataValue = (bounds: BaseBounds, base: string): string => {
  const chroma = `sqrt(max(a * a + b * b, ${round(bounds.chromaFloor ** 2, FLOOR_DIGITS)}))`;
  const light = `clamp(${numeral(bounds.lightness.min)}, l, ${numeral(bounds.lightness.max)})`;

  return `oklab(from ${base} calc(${chroma} * 2) calc(a / ${chroma}) calc(b / ${chroma}) / calc(${light} * 2 - 1))`;
};

const formulaValue = (formula: StepFormula, bounds: BaseBounds, data: string): string => {
  const chromaTerm = `clamp(${numeral(bounds.chroma.min * 2)}, l, ${numeral(bounds.chroma.max * 2)})`;
  const lightness = polynomial(formula.lightness, chromaTerm);
  const along = polynomial(formula.along, chromaTerm);
  const across = polynomial(formula.across, chromaTerm);

  if (across === '0') {
    return `oklab(from ${data} calc(${lightness}) calc(l * (${along}) * a) calc(l * (${along}) * b) / 1)`;
  }

  return `oklab(from ${data} calc(${lightness}) calc(l * ((${along}) * a - (${across}) * b)) calc(l * ((${across}) * a + (${along}) * b)) / 1)`;
};

const mixValue = (shares: MixShares, reference: (source: MixSource) => string): string => {
  const parts = sortBy(
    MIX_SOURCES.reduce<MixPart[]>((kept, source) => {
      const share = shares[source];

      return share === undefined ? kept : [...kept, { source, share }];
    }, []),
    (part) => -part.share,
  );

  return parts.reduce(
    (mixed, part) => ({
      held: mixed.held + part.share,
      text:
        mixed.held === 0
          ? reference(part.source)
          : `color-mix(in oklab, ${mixed.text} ${round((mixed.held / (mixed.held + part.share)) * 100, PERCENT_DIGITS)}%, ${reference(part.source)})`,
    }),
    { held: 0, text: '' },
  ).text;
};

export const stepValues = (
  model: ScaleModel,
  scheme: Scheme,
  names: ScaleNames,
): Readonly<Record<FittedStep, string>> => {
  const { formulas, mixes } = model.schemes[scheme];
  const data = `var(${names.data})`;

  const reference = (source: MixSource): string =>
    typeof source === 'string' ? source : `var(${names.step(source)})`;

  return {
    1: mixValue(mixes[1], reference),
    2: mixValue(mixes[2], reference),
    3: mixValue(mixes[3], reference),
    4: mixValue(mixes[4], reference),
    5: formulaValue(formulas[5], model.base, data),
    6: mixValue(mixes[6], reference),
    7: mixValue(mixes[7], reference),
    8: formulaValue(formulas[8], model.base, data),
    11: formulaValue(formulas[11], model.base, data),
    12: formulaValue(formulas[12], model.base, data),
  };
};
