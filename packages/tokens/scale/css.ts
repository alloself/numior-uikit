import { ceil, round, sortBy } from 'lodash-es';
import { inkRegistered, inkShared, inkStages } from './contrast-css.ts';
import { MIX_SOURCES } from './predict.ts';
import {
  ALPHA_FLOOR,
  ALPHA_PAPER,
  Axis,
  BASE_STEP,
  CHROMA_SCALE,
  FORMULA_STEPS,
  FillState,
  GREY,
  INK_FILL_STEP,
  INK_STEP,
  LABEL_STEP,
  MIDDLE_LIGHTNESS,
  MIXED_STEPS,
  PRESSED_STEP,
  PRESSED_TINT,
  SHIFTED_STEP,
  STATE_ROOM,
  SWITCH_GAIN,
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
  ScaleStep,
  StepFormula,
  TermWeights,
} from './scale.types.ts';

const DIGITS = 4;
const PERCENT_DIGITS = 3;
const FLOOR_DIGITS = 8;
const PAPER_DIGITS = 7;
const TONES: readonly Tone[] = Object.values(Tone);
const SCHEMES: readonly Scheme[] = Object.values(Scheme);
const AXES: readonly Axis[] = Object.values(Axis);
const FILL_STATES: readonly FillState[] = Object.values(FillState);
const POLYNOMIAL_STEPS: readonly PolynomialStep[] = [...FORMULA_STEPS, SHIFTED_STEP];
const STEPS: readonly FittedStep[] = sortBy([...MIXED_STEPS, ...POLYNOMIAL_STEPS]);
const ALL_STEPS: readonly ScaleStep[] = [1, 2, 3, 4, 5, 6, 7, 8, BASE_STEP, 10, 11, 12];
const SRGB_CHANNELS = ['r', 'g', 'b'] as const;
const LIGHT_SCOPES = [':root', '.nui-theme--system', '.nui-theme--light'];
const SYSTEM_DARK_SCOPES = [':root:not(.nui-theme--light)', '.nui-theme--system'];
const DARK_SCOPES = ['.nui-theme--dark'];
const DATA_CHANNELS = '--nui-scale-data';
const TURN = '--nui-scale-turn';
const DARK_TINT = '--nui-scale-dark-tint';
const ALPHA_COVER = '--nui-scale-alpha-cover';
const ALPHA_CHANNELS = '--nui-scale-alpha-channels';

const OWN_CHANNELS: Readonly<Record<Axis, string>> = {
  l: 'alpha',
  a: `a * l / ${CHROMA_SCALE}`,
  b: `b * l / ${CHROMA_SCALE}`,
};

const ACCENT_SELECTOR = /\.nui-theme--accent-[a-z]+(?=\s*\{)/g;
const ACCENT_SCOPE = '.nui-theme--accent';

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
  const chromaTerm = `clamp(${numeral(bounds.chroma.min * CHROMA_SCALE)}, l, ${numeral(bounds.chroma.max * CHROMA_SCALE)})`;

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

const stateProperty = (scheme: Scheme, state: FillState): string =>
  `--nui-scale-${scheme}-${state}`;

const labelProperty = (state: FillState): string => `--nui-scale-label-${state}`;

const roomProperty = (scheme: Scheme): string => `--nui-scale-${scheme}-room`;

const read = (name: string): string => `var(${name})`;

const grouped = (name: string): string => `(${read(name)})`;

const dataChannels = (bounds: BaseBounds): string => {
  const chroma = `sqrt(max(a * a + b * b, ${round(bounds.chromaFloor ** 2, FLOOR_DIGITS)}))`;

  return `calc(${chroma} * ${CHROMA_SCALE}) calc(a / ${chroma}) calc(b / ${chroma}) / l`;
};

const dataValue = (tone: Tone): string => `oklab(from var(--color-${tone}) ${read(DATA_CHANNELS)})`;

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

const towardLabel = (lightness: string): string =>
  `${lightness} + ${read(TURN)} * ${numeral(LABEL_STEP.rise)} / (${lightness} + ${numeral(LABEL_STEP.offset)})`;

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
    const labelled = axis === Axis.L ? grouped(labelProperty(state)) : `(${OWN_CHANNELS[axis]})`;

    return `calc(${labelled} + ${read(roomProperty(scheme))} * (${regularChannel(scheme, state, axis)} - ${labelled}))`;
  });

  return `${lightness} ${a} ${b} / 1`;
};

const statesShared = (): Declaration[] => [
  {
    name: TURN,
    value: `clamp(-1, (${numeral(MIDDLE_LIGHTNESS)} - alpha) * ${SWITCH_GAIN}, 1)`,
  },
  { name: labelProperty(FillState.Hover), value: towardLabel(OWN_CHANNELS.l) },
  {
    name: labelProperty(FillState.Pressed),
    value: towardLabel(grouped(labelProperty(FillState.Hover))),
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

const greyValue = (rung: LadderStep, step: FittedStep): string => {
  const a = chain([product(rung.along, 'a'), product(-rung.across, 'b')]);
  const b = chain([product(rung.across, 'a'), product(rung.along, 'b')]);

  const lightness =
    step === SHIFTED_STEP ? `clamp(0, l + ${numeral(rung.lightness)}, 1)` : numeral(rung.lightness);

  return `oklab(from var(--color-${GREY}) ${lightness} calc(${a}) calc(${b}))`;
};

const alphaCover = (scheme: Scheme): string => {
  if (scheme === Scheme.Light) {
    return '1 - min(r, g, b)';
  }

  const paper = ceil(ALPHA_PAPER.dark, PAPER_DIGITS);
  const rise = `max(r, g, b) - ${paper}`;

  return `max((${rise}) / ${round(1 - ALPHA_PAPER.dark, PAPER_DIGITS)}, min((${paper} - min(r, g, b)) / ${paper}, 1 - ${SWITCH_GAIN} * (${rise})))`;
};

const alphaChannels = (scheme: Scheme): string => {
  const paper = round(ALPHA_PAPER[scheme], PAPER_DIGITS);

  return SRGB_CHANNELS.map(
    (channel) => `calc(${paper} + (${channel} - ${paper}) / max(alpha, ${ALPHA_FLOOR}))`,
  ).join(' ');
};

const alphaShared = (scheme: Scheme): Declaration[] => [
  { name: ALPHA_COVER, value: alphaCover(scheme) },
  { name: ALPHA_CHANNELS, value: alphaChannels(scheme) },
];

const solidOf = (scale: string, step: ScaleStep): string =>
  step === BASE_STEP ? `var(--color-${scale})` : read(stepProperty(scale, step));

const alphaValue = (solid: string): string =>
  `color(from color(from ${solid} srgb r g b / calc(${read(ALPHA_COVER)})) srgb ${read(ALPHA_CHANNELS)})`;

const alphasOf = (scale: string): Declaration[] =>
  ALL_STEPS.map((step) => ({
    name: `--color-${scale}-a${step}`,
    value: alphaValue(solidOf(scale, step)),
  }));

const schemeOf = (model: ScaleModel, scheme: Scheme): Declaration[] => [
  ...TONES.flatMap((tone) => [dataOf(tone), ...toneSteps(model, scheme, tone)]),
  ...STEPS.map((step) => ({
    name: stepProperty(GREY, step),
    value: greyValue(model.grey[scheme][step], step),
  })),
  ...alphaShared(scheme),
];

const accentOf = (model: ScaleModel): Declaration[] => {
  const dark = toneSteps(model, Scheme.Dark, Tone.Primary);

  return [
    dataOf(Tone.Primary),
    ...toneSteps(model, Scheme.Light, Tone.Primary).map(({ name, value }, index) => ({
      name,
      value: `light-dark(${value}, ${dark[index]?.value ?? value})`,
    })),
  ];
};

export const scaleSheet = (model: ScaleModel): ScaleSheet => ({
  registered: [
    ...[...TONES, GREY].flatMap((scale) => STEPS.map((step) => stepProperty(scale, step))),
    ...TONES.flatMap((tone) => inkRegistered(stepProperty(tone, INK_STEP))),
  ],
  shared: sharedOf(model),
  schemes: {
    light: schemeOf(model, Scheme.Light),
    dark: schemeOf(model, Scheme.Dark),
  },
  accent: accentOf(model),
  states: TONES.flatMap(statesOf),
  alphas: [...TONES, GREY].flatMap(alphasOf),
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
  `${rule([`:where(${[ACCENT_SCOPE, ...selectors].join(', ')})`], sheet.accent)}\n`;
