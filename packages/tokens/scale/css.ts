import { round, sortBy } from 'lodash-es';
import { MIX_SOURCES } from './predict.ts';
import {
  Axis,
  FORMULA_STEPS,
  GREY,
  MIXED_STEPS,
  SHIFTED_STEP,
  Scheme,
  TEXT_STEPS,
  Tone,
} from './scale.types.ts';
import type {
  BaseBounds,
  Declaration,
  FittedStep,
  LadderStep,
  MixPart,
  MixShares,
  MixSource,
  PolynomialStep,
  ScaleModel,
  ScaleSheet,
  StepFormula,
  TermWeights,
} from './scale.types.ts';

const DIGITS = 4;
const PERCENT_DIGITS = 3;
const FLOOR_DIGITS = 8;
const TONES: readonly Tone[] = Object.values(Tone);
const SCHEMES: readonly Scheme[] = Object.values(Scheme);
const AXES: readonly Axis[] = Object.values(Axis);
const POLYNOMIAL_STEPS: readonly PolynomialStep[] = [...FORMULA_STEPS, SHIFTED_STEP];
const STEPS: readonly FittedStep[] = sortBy([...MIXED_STEPS, ...POLYNOMIAL_STEPS]);
const LIGHT_SCOPES = [':root', '.nui-theme--system', '.nui-theme--light'];
const SYSTEM_DARK_SCOPES = [':root:not(.nui-theme--light)', '.nui-theme--system'];
const DARK_SCOPES = ['.nui-theme--dark'];
const ACCENT_SELECTOR = /\.nui-theme--accent-[a-z]+(?=\s*\{)/g;

const numeral = (value: number): string => String(round(value, DIGITS));

const product = (weight: number, factor: string): string => {
  if (round(weight, DIGITS) === 0) {
    return '';
  }

  return factor === '' ? numeral(weight) : `${numeral(weight)} * ${factor}`;
};

const chain = (parts: readonly string[]): string => {
  const text = parts.filter((part) => part !== '').join(' + ');

  return text === '' ? '0' : text;
};

const nested = (factor: string, inner: string): string =>
  inner === '0' ? '' : `${factor} * (${inner})`;

const polynomial = (weights: TermWeights, bounds: BaseBounds): string => {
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
  const lightTerm = `clamp(${numeral(bounds.lightness.min)}, alpha, ${numeral(bounds.lightness.max)})`;
  const chromaTerm = `clamp(${numeral(bounds.chroma.min * 2)}, l, ${numeral(bounds.chroma.max * 2)})`;

  return chain([
    product(one, ''),
    nested('b', sinPart),
    nested('a', cosPart),
    product(light, lightTerm),
    product(chroma, chromaTerm),
  ]);
};

export const stepProperty = (scale: string, step: FittedStep): string => `--nui-${scale}-${step}`;

const dataProperty = (tone: Tone): string => `--nui-${tone}-data`;

const channelProperty = (scheme: Scheme, step: PolynomialStep, axis: Axis): string =>
  `--nui-scale-${scheme}-${step}-${axis}`;

const dataValue = (bounds: BaseBounds, tone: Tone): string => {
  const chroma = `sqrt(max(a * a + b * b, ${round(bounds.chromaFloor ** 2, FLOOR_DIGITS)}))`;

  return `oklab(from var(--color-${tone}) calc(${chroma} * 2) calc(a / ${chroma}) calc(b / ${chroma}) / l)`;
};

const formulaOf = (model: ScaleModel, scheme: Scheme, step: PolynomialStep): StepFormula =>
  step === SHIFTED_STEP ? model.schemes[scheme].shift : model.schemes[scheme].formulas[step];

const lightnessOf = (scheme: Scheme, step: PolynomialStep, lightness: string): string => {
  if (step === SHIFTED_STEP) {
    return `clamp(0, alpha + ${lightness}, 1)`;
  }

  return scheme === Scheme.Light && TEXT_STEPS.includes(step)
    ? `min(${lightness}, alpha)`
    : lightness;
};

const channelsOf = (
  model: ScaleModel,
  scheme: Scheme,
  step: PolynomialStep,
): Readonly<Record<Axis, string>> => {
  const formula = formulaOf(model, scheme, step);
  const along = polynomial(formula.along, model.base);
  const across = polynomial(formula.across, model.base);

  return {
    l: lightnessOf(scheme, step, polynomial(formula.lightness, model.base)),
    a: `l * ((${along}) * a - (${across}) * b)`,
    b: `l * ((${across}) * a + (${along}) * b)`,
  };
};

const sharedOf = (model: ScaleModel): Declaration[] =>
  SCHEMES.flatMap((scheme) =>
    POLYNOMIAL_STEPS.flatMap((step) => {
      const channels = channelsOf(model, scheme, step);

      return AXES.map((axis) => ({
        name: channelProperty(scheme, step, axis),
        value: channels[axis],
      }));
    }),
  );

const formulaValue = (scheme: Scheme, step: PolynomialStep, tone: Tone): string => {
  const [lightness, a, b] = AXES.map((axis) => `calc(var(${channelProperty(scheme, step, axis)}))`);

  return `oklab(from var(${dataProperty(tone)}) ${lightness} ${a} ${b} / 1)`;
};

const mixValue = (shares: MixShares, tone: Tone): string => {
  const reference = (source: MixSource): string =>
    typeof source === 'string' ? source : `var(${stepProperty(tone, source)})`;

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

const toneSteps = (model: ScaleModel, scheme: Scheme, tone: Tone): Declaration[] =>
  sortBy(
    [
      ...POLYNOMIAL_STEPS.map((step) => ({ step, value: formulaValue(scheme, step, tone) })),
      ...MIXED_STEPS.map((step) => ({
        step,
        value: mixValue(model.schemes[scheme].mixes[step], tone),
      })),
    ],
    (entry) => entry.step,
  ).map(({ step, value }) => ({ name: stepProperty(tone, step), value }));

const dataOf = (model: ScaleModel, tone: Tone): Declaration => ({
  name: dataProperty(tone),
  value: dataValue(model.base, tone),
});

const greyValue = (rung: LadderStep, step: FittedStep): string => {
  const a = chain([product(rung.along, 'a'), product(-rung.across, 'b')]);
  const b = chain([product(rung.across, 'a'), product(rung.along, 'b')]);

  const lightness =
    step === SHIFTED_STEP ? `clamp(0, l + ${numeral(rung.lightness)}, 1)` : numeral(rung.lightness);

  return `oklab(from var(--color-${GREY}) ${lightness} calc(${a}) calc(${b}))`;
};

const schemeOf = (model: ScaleModel, scheme: Scheme): Declaration[] => [
  ...TONES.flatMap((tone) => [dataOf(model, tone), ...toneSteps(model, scheme, tone)]),
  ...STEPS.map((step) => ({
    name: stepProperty(GREY, step),
    value: greyValue(model.grey[scheme][step], step),
  })),
];

const accentOf = (model: ScaleModel): Declaration[] => {
  const dark = toneSteps(model, Scheme.Dark, Tone.Primary);

  return [
    dataOf(model, Tone.Primary),
    ...toneSteps(model, Scheme.Light, Tone.Primary).map(({ name, value }, index) => ({
      name,
      value: `light-dark(${value}, ${dark[index]?.value ?? value})`,
    })),
  ];
};

export const scaleSheet = (model: ScaleModel): ScaleSheet => ({
  registered: [...TONES, GREY].flatMap((scale) => STEPS.map((step) => stepProperty(scale, step))),
  shared: sharedOf(model),
  schemes: {
    light: schemeOf(model, Scheme.Light),
    dark: schemeOf(model, Scheme.Dark),
  },
  accent: accentOf(model),
});

const registration = (name: string): string =>
  `@property ${name} {\n  syntax: '<color>';\n  inherits: true;\n  initial-value: transparent;\n}`;

const rule = (
  selectors: readonly string[],
  declarations: readonly Declaration[],
  indent = '',
): string =>
  [
    `${indent}${selectors.join(`,\n${indent}`)} {`,
    ...declarations.map(({ name, value }) => `${indent}  ${name}: ${value};`),
    `${indent}}`,
  ].join('\n');

export const renderScale = (sheet: ScaleSheet): string =>
  [
    ...sheet.registered.map(registration),
    rule([':root'], sheet.shared),
    rule(LIGHT_SCOPES, sheet.schemes.light),
    `@media (prefers-color-scheme: dark) {\n${rule(SYSTEM_DARK_SCOPES, sheet.schemes.dark, '  ')}\n}`,
    rule(DARK_SCOPES, sheet.schemes.dark),
    '',
  ].join('\n\n');

export const accentSelectors = (css: string): string[] =>
  Array.from(new Set(Array.from(css.matchAll(ACCENT_SELECTOR), ([selector]) => selector)));

export const renderAccentScale = (sheet: ScaleSheet, selectors: readonly string[]): string =>
  `${rule([`:where(${selectors.join(', ')})`], sheet.accent)}\n`;
