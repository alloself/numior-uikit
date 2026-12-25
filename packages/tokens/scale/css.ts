import { round, sortBy, without } from 'lodash-es';
import { alphaShared, alphasOf } from './alpha-css.ts';
import { inkRegistered, inkShared, inkStages } from './contrast-css.ts';
import { chain, numeral, product, read, stepProperty } from './css-text.ts';
import { greySteps, neutralColours, neutralKeys } from './grey-css.ts';
import { labelKey, labelProperty, labelShared, labelValue } from './label-css.ts';
import { MIX_SOURCES } from './predict.ts';
import { softsOf } from './soft-css.ts';
import {
  Axis,
  CHROMA_SCALE,
  FORMULA_STEPS,
  FillState,
  GREY,
  INK_FILL_STEP,
  INK_STEP,
  LabelTone,
  TURNED_STEP,
  MIDDLE_LIGHTNESS,
  MIXED_STEPS,
  PRESSED_STEP,
  PRESSED_TINT,
  SHIFTED_STEP,
  STATE_ROOM,
  SWITCH_GAIN,
  Scheme,
  TEXT_STEPS,
  TEXT_STEP_GAP,
  Tone,
} from './scale.types.ts';
import type {
  AccentRules,
  BaseBounds,
  Declaration,
  FittedStep,
  MixPart,
  MixShares,
  MixSource,
  PolynomialStep,
  ScaleModel,
  ScaleSheet,
  StepFormula,
  TermWeights,
} from './scale.types.ts';

const PERCENT_DIGITS = 3;
const FLOOR_DIGITS = 8;
const TONES: readonly Tone[] = Object.values(Tone);
const LABEL_TONES: readonly LabelTone[] = Object.values(LabelTone);
const SCHEMES: readonly Scheme[] = Object.values(Scheme);
const AXES: readonly Axis[] = Object.values(Axis);
const FILL_STATES: readonly FillState[] = Object.values(FillState);
const POLYNOMIAL_STEPS: readonly PolynomialStep[] = [...FORMULA_STEPS, SHIFTED_STEP];
const STEPS: readonly FittedStep[] = sortBy([...MIXED_STEPS, ...POLYNOMIAL_STEPS]);
const LIGHT_SCOPES = [':root', '.nui-theme--system', '.nui-theme--light'];
const SYSTEM_DARK_SCOPES = [':root:not(.nui-theme--light)', '.nui-theme--system'];
const DARK_SCOPES = ['.nui-theme--dark'];
const DATA_CHANNELS = '--nui-scale-data';
const TURN = '--nui-scale-turn';
const DARK_TINT = '--nui-scale-dark-tint';

const OWN_CHANNELS: Readonly<Record<Axis, string>> = {
  l: 'alpha',
  a: `a * l / ${CHROMA_SCALE}`,
  b: `b * l / ${CHROMA_SCALE}`,
};

const ACCENT_SELECTOR = /\.nui-theme--accent-[a-z]+(?=\s*\{)/g;
const ACCENT_SCOPE = '.nui-theme--accent';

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
  const chromaTerm = `clamp(${numeral(bounds.chroma.min * CHROMA_SCALE)}, l, ${numeral(bounds.chroma.max * CHROMA_SCALE)})`;

  return chain([
    product(one, ''),
    nested('b', sinPart),
    nested('a', cosPart),
    product(light, lightTerm),
    product(chroma, chromaTerm),
  ]);
};

const dataProperty = (tone: Tone): string => `--nui-${tone}-data`;

const channelProperty = (scheme: Scheme, step: PolynomialStep, axis: Axis): string =>
  `--nui-scale-${scheme}-${step}-${axis}`;

const stateProperty = (scheme: Scheme, state: FillState): string =>
  `--nui-scale-${scheme}-${state}`;

const turnedProperty = (state: FillState): string => `--nui-scale-turned-${state}`;

const roomProperty = (scheme: Scheme): string => `--nui-scale-${scheme}-room`;

const grouped = (name: string): string => `(${read(name)})`;

const dataChannels = (bounds: BaseBounds): string => {
  const chroma = `sqrt(max(a * a + b * b, ${round(bounds.chromaFloor ** 2, FLOOR_DIGITS)}))`;

  return `calc(${chroma} * ${CHROMA_SCALE}) calc(a / ${chroma}) calc(b / ${chroma}) / l`;
};

const dataValue = (tone: Tone): string => `oklab(from var(--color-${tone}) ${read(DATA_CHANNELS)})`;

const formulaOf = (model: ScaleModel, scheme: Scheme, step: PolynomialStep): StepFormula =>
  step === SHIFTED_STEP ? model.schemes[scheme].shift : model.schemes[scheme].formulas[step];

const textOrder = (step: PolynomialStep): number =>
  TEXT_STEPS.findIndex((textStep) => textStep === step) + 1;

const lightnessOf = (scheme: Scheme, step: PolynomialStep, lightness: string): string => {
  if (step === SHIFTED_STEP) {
    return `clamp(0, alpha + ${lightness}, 1)`;
  }

  const order = textOrder(step);

  if (scheme === Scheme.Dark || order === 0) {
    return lightness;
  }

  const hover = grouped(channelProperty(scheme, SHIFTED_STEP, Axis.L));

  return `min(${lightness}, max(${hover} - ${numeral(order * TEXT_STEP_GAP)}, 0))`;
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

const towardLabel = (lightness: string): string =>
  `${lightness} + ${read(TURN)} * ${numeral(TURNED_STEP.rise)} / (${lightness} + ${numeral(TURNED_STEP.offset)})`;

const roomOf = (scheme: Scheme): string => {
  const lightness = grouped(channelProperty(scheme, SHIFTED_STEP, Axis.L));

  return `clamp(0, min(${lightness} - ${numeral(STATE_ROOM.min)}, ${numeral(STATE_ROOM.max)} - ${lightness}) * ${SWITCH_GAIN}, 1)`;
};

const tintOf = (): string => {
  const lightness = grouped(channelProperty(Scheme.Dark, SHIFTED_STEP, Axis.L));

  return `min(${numeral(PRESSED_TINT)}, ${numeral(PRESSED_STEP)} * ${lightness} / max(1 - ${lightness}, ${numeral(1 - STATE_ROOM.max)}))`;
};

const regularChannel = (scheme: Scheme, state: FillState, axis: Axis): string => {
  const hover = grouped(channelProperty(scheme, SHIFTED_STEP, axis));

  if (state === FillState.Hover) {
    return hover;
  }
  if (scheme === Scheme.Light) {
    return `${hover} * ${numeral(1 - PRESSED_STEP)}`;
  }

  return axis === Axis.L
    ? `${hover} + (1 - ${hover}) * ${read(DARK_TINT)}`
    : `${hover} * (1 - ${read(DARK_TINT)})`;
};

const stateChannels = (scheme: Scheme, state: FillState): string => {
  const [lightness, a, b] = AXES.map((axis) => {
    const turned = axis === Axis.L ? grouped(turnedProperty(state)) : `(${OWN_CHANNELS[axis]})`;

    return `calc(${turned} + ${read(roomProperty(scheme))} * (${regularChannel(scheme, state, axis)} - ${turned}))`;
  });

  return `${lightness} ${a} ${b} / 1`;
};

const statesShared = (): Declaration[] => [
  {
    name: TURN,
    value: `clamp(-1, (${numeral(MIDDLE_LIGHTNESS)} - alpha) * ${SWITCH_GAIN}, 1)`,
  },
  { name: turnedProperty(FillState.Hover), value: towardLabel(OWN_CHANNELS.l) },
  {
    name: turnedProperty(FillState.Pressed),
    value: towardLabel(grouped(turnedProperty(FillState.Hover))),
  },
  { name: DARK_TINT, value: tintOf() },
  ...SCHEMES.flatMap((scheme) => [
    { name: roomProperty(scheme), value: roomOf(scheme) },
    ...FILL_STATES.map((state) => ({
      name: stateProperty(scheme, state),
      value: stateChannels(scheme, state),
    })),
  ]),
];

const sharedOf = (model: ScaleModel): Declaration[] => [
  ...SCHEMES.flatMap((scheme) =>
    POLYNOMIAL_STEPS.flatMap((step) => {
      const channels = channelsOf(model, scheme, step);

      return AXES.map((axis) => ({
        name: channelProperty(scheme, step, axis),
        value: channels[axis],
      }));
    }),
  ),
  { name: DATA_CHANNELS, value: dataChannels(model.base) },
  ...statesShared(),
  ...inkShared(),
  ...labelShared(),
];

const stateValue = (scheme: Scheme, state: FillState, tone: Tone): string =>
  `oklab(from ${dataValue(tone)} ${read(stateProperty(scheme, state))})`;

const statesOf = (tone: Tone): Declaration[] =>
  FILL_STATES.map((state) => ({
    name: `--color-${tone}-${state}`,
    value: `light-dark(${stateValue(Scheme.Light, state, tone)}, ${stateValue(Scheme.Dark, state, tone)})`,
  }));

const formulaValue = (scheme: Scheme, step: PolynomialStep, tone: Tone): string => {
  const [lightness, a, b] = AXES.map((axis) => `calc(var(${channelProperty(scheme, step, axis)}))`);

  return `oklab(from var(${dataProperty(tone)}) ${lightness} ${a} ${b} / 1)`;
};

const polynomialSteps = (scheme: Scheme, step: PolynomialStep, tone: Tone): Declaration[] => {
  const name = stepProperty(tone, step);
  const value = formulaValue(scheme, step, tone);

  return step === INK_STEP
    ? inkStages(scheme, name, value, read(stepProperty(tone, INK_FILL_STEP)))
    : [{ name, value }];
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
      ...POLYNOMIAL_STEPS.map((step) => ({
        step,
        declarations: polynomialSteps(scheme, step, tone),
      })),
      ...MIXED_STEPS.map((step) => ({
        step,
        declarations: [
          {
            name: stepProperty(tone, step),
            value: mixValue(model.schemes[scheme].mixes[step], tone),
          },
        ],
      })),
    ],
    (entry) => entry.step,
  ).flatMap(({ declarations }) => declarations);

const dataOf = (tone: Tone): Declaration => ({ name: dataProperty(tone), value: dataValue(tone) });

const labelsOf = (scheme: Scheme, tones: readonly LabelTone[]): Declaration[] =>
  tones.map((tone) => ({ name: labelProperty(tone), value: labelValue(scheme, tone) }));

const schemeOf = (model: ScaleModel, scheme: Scheme): Declaration[] => [
  ...TONES.flatMap((tone) => [dataOf(tone), ...toneSteps(model, scheme, tone)]),
  ...labelsOf(scheme, LABEL_TONES),
  ...greySteps(model, scheme),
  ...alphaShared(scheme),
];

const inBothSchemes = (coloursOf: (scheme: Scheme) => readonly Declaration[]): Declaration[] => {
  const dark = coloursOf(Scheme.Dark);

  return coloursOf(Scheme.Light).map(({ name, value }, index) => ({
    name,
    value: `light-dark(${value}, ${dark[index]?.value ?? value})`,
  }));
};

const scopeOf = (model: ScaleModel, tone: Tone): Declaration[] => [
  dataOf(tone),
  ...inBothSchemes((scheme) => toneSteps(model, scheme, tone)),
];

const accentOf = (model: ScaleModel): AccentRules => ({
  primary: [
    ...scopeOf(model, Tone.Primary),
    ...inBothSchemes((scheme) => labelsOf(scheme, [Tone.Primary])),
  ],
  otherScales: [
    ...without(TONES, Tone.Primary).flatMap((tone) => scopeOf(model, tone)),
    ...inBothSchemes((scheme) => greySteps(model, scheme)),
    ...inBothSchemes((scheme) => labelsOf(scheme, without(LABEL_TONES, Tone.Primary))),
  ],
  primaryLabel: inBothSchemes((scheme) => [
    { name: labelKey(Tone.Primary), value: labelValue(scheme, Tone.Primary) },
  ]),
});

export const scaleSheet = (model: ScaleModel): ScaleSheet => {
  const neutrals = neutralColours(model);

  return {
    registered: [
      ...[...TONES, GREY].flatMap((scale) => STEPS.map((step) => stepProperty(scale, step))),
      ...TONES.flatMap((tone) => inkRegistered(stepProperty(tone, INK_STEP))),
      ...LABEL_TONES.map(labelProperty),
      ...neutrals.map(({ name }) => name),
    ],
    shared: sharedOf(model),
    schemes: {
      light: schemeOf(model, Scheme.Light),
      dark: schemeOf(model, Scheme.Dark),
    },
    accent: accentOf(model),
    neutrals,
    neutralKeys: neutralKeys(),
    states: TONES.flatMap(statesOf),
    softs: TONES.flatMap(softsOf),
    alphas: [...TONES, GREY].flatMap(alphasOf),
  };
};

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
    rule([':root'], [...sheet.shared, ...sheet.neutrals]),
    rule(LIGHT_SCOPES, sheet.schemes.light),
    `@media (prefers-color-scheme: dark) {\n${rule(SYSTEM_DARK_SCOPES, sheet.schemes.dark, '  ')}\n}`,
    rule(DARK_SCOPES, sheet.schemes.dark),
    '',
  ].join('\n\n');

export const accentSelectors = (css: string): string[] =>
  Array.from(new Set(Array.from(css.matchAll(ACCENT_SELECTOR), ([selector]) => selector)));

export const renderAccentScale = (sheet: ScaleSheet, selectors: readonly string[]): string =>
  [
    rule([`:where(${[ACCENT_SCOPE, ...selectors].join(', ')})`], sheet.accent.primary),
    rule([`:where(${ACCENT_SCOPE})`], [...sheet.accent.otherScales, ...sheet.accent.primaryLabel]),
    rule(selectors, sheet.accent.primaryLabel),
    '',
  ].join('\n\n');
