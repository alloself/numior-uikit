import { max } from 'lodash-es';
import { alphaOf, overPaper } from '../../../packages/tokens/scale/alpha.ts';
import { SCALE_MODEL } from '../../../packages/tokens/scale/model.ts';
import { labelOf } from '../../../packages/tokens/scale/label.ts';
import {
  distance,
  hexToOklab,
  linearToOklab,
  oklabToSrgb,
} from '../../../packages/tokens/scale/oklab.ts';
import { greyScaleOf, scaleOf, statesOf } from '../../../packages/tokens/scale/predict.ts';
import { ALPHA_PAPER, GREY, INK_STEP } from '../../../packages/tokens/scale/scale.types.ts';
import type {
  AlphaColour,
  FillState,
  FittedStep,
  Oklab,
  ScaleSteps,
  Scheme,
  Srgb,
} from '../../../packages/tokens/scale/scale.types.ts';
import { contrastOn, lowestContrast } from '../../../packages/tokens/test/support/text-contrast.ts';
import type { TextContrast } from '../../../packages/tokens/test/support/text-contrast.ts';

export interface ScaleReading {
  readonly name: string;
  readonly mixDigits?: number | undefined;
  readonly colours: readonly Oklab[];
}

export interface AlphaReading {
  readonly name: string;
  readonly colours: readonly AlphaColour[];
}

interface Notation {
  readonly pattern: RegExp;
  readonly read: (first: number, second: number, third: number) => Oklab;
}

const SRGB = /^color\(srgb (-?[\d.e-]+) (-?[\d.e-]+) (-?[\d.e-]+)(?: \/ (-?[\d.e-]+))?\)$/;
const LINEAR = /^color\(srgb-linear (-?[\d.e-]+) (-?[\d.e-]+) (-?[\d.e-]+)\)$/;
const LEVELS = 255;
const OKLAB = /^oklab\((-?[\d.e-]+) (-?[\d.e-]+) (-?[\d.e-]+)\)$/;
const OKLCH = /^oklch\((-?[\d.e-]+) (-?[\d.e-]+) (-?[\d.e-]+)\)$/;
const HEX = /^#[\da-f]{6}$/i;
const SHOWN_STEPS: readonly FittedStep[] = [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12];
const TEXT_FILLS: readonly FittedStep[] = [1, 2, 3, 4, 5];
const BASE_AT = 8;
const HALF_TURN = 180;

const NOTATIONS: readonly Notation[] = [
  { pattern: OKLAB, read: (l, a, b) => ({ l, a, b }) },
  { pattern: LINEAR, read: linearToOklab },
  {
    pattern: OKLCH,
    read: (l, chroma, hue) => ({
      l,
      a: chroma * Math.cos((hue * Math.PI) / HALF_TURN),
      b: chroma * Math.sin((hue * Math.PI) / HALF_TURN),
    }),
  },
];

export const parseColour = (text: string): Oklab => {
  const notation = NOTATIONS.find(({ pattern }) => pattern.test(text));

  if (notation === undefined) {
    throw new Error(`The colour is none of oklab(), oklch() and color(srgb-linear …): ${text}`);
  }

  const [, first, second, third] = notation.pattern.exec(text) ?? [];

  return notation.read(Number(first), Number(second), Number(third));
};

export const parseAlpha = (text: string): AlphaColour => {
  const [, red, green, blue, alpha = '1'] = SRGB.exec(text) ?? [];

  if (red === undefined || green === undefined || blue === undefined) {
    throw new Error(`The colour is not color(srgb …): ${text}`);
  }

  return { red: Number(red), green: Number(green), blue: Number(blue), alpha: Number(alpha) };
};

const writtenColour = (text: string): Oklab =>
  HEX.test(text) ? hexToOklab(text) : parseColour(text);

const baseOf = ({ name, colours }: ScaleReading): Oklab => {
  const base = colours[BASE_AT];

  if (base === undefined) {
    throw new Error(`The scale ${name} shows no base step`);
  }

  return base;
};

const expectedOf = (reading: ScaleReading, scheme: Scheme): ScaleSteps =>
  reading.name === GREY
    ? greyScaleOf(SCALE_MODEL, scheme, baseOf(reading))
    : scaleOf(SCALE_MODEL, scheme, baseOf(reading), reading.mixDigits);

const gapOf = (reading: ScaleReading, scheme: Scheme): number => {
  const expected = expectedOf(reading, scheme);

  return (
    max(
      SHOWN_STEPS.map((step) => {
        const shown = reading.colours[step - 1];

        return shown === undefined ? Infinity : distance(shown, expected[step]);
      }),
    ) ?? Infinity
  );
};

export const stepGap = (
  shown: string | undefined,
  base: string,
  scheme: Scheme,
  step: FittedStep,
): number =>
  shown === undefined
    ? Infinity
    : distance(parseColour(shown), scaleOf(SCALE_MODEL, scheme, writtenColour(base))[step]);

export const gapToModel = (readings: readonly ScaleReading[], scheme: Scheme): number =>
  max(readings.map((reading) => gapOf(reading, scheme))) ?? Infinity;

const readingOf = (readings: readonly ScaleReading[], name: string): ScaleReading => {
  const reading = readings.find((entry) => entry.name === name);

  if (reading === undefined) {
    throw new Error(`No scale ${name} was read`);
  }

  return reading;
};

export const baseOfScale = (readings: readonly ScaleReading[], name: string): Oklab =>
  baseOf(readingOf(readings, name));

export const stepOfScale = (
  readings: readonly ScaleReading[],
  name: string,
  step: FittedStep,
): Oklab => {
  const shown = readingOf(readings, name).colours[step - 1];

  if (shown === undefined) {
    throw new Error(`The scale ${name} shows no step ${step}`);
  }

  return shown;
};

export const textContrast = (
  readings: readonly ScaleReading[],
  names: readonly string[],
): TextContrast =>
  lowestContrast(
    names.map((name) =>
      contrastOn(
        stepOfScale(readings, name, INK_STEP),
        TEXT_FILLS.map((fill) => stepOfScale(readings, name, fill)),
      ),
    ),
  );

export const stateGap = (shown: Oklab, base: Oklab, scheme: Scheme, state: FillState): number =>
  distance(shown, statesOf(SCALE_MODEL, scheme, base)[state]);

export const labelGap = (label: Oklab, fill: Oklab, scheme: Scheme): number =>
  distance(label, labelOf(scheme, fill));

export const labelTextGap = (shown: string | undefined, fill: string, scheme: Scheme): number =>
  shown === undefined ? Infinity : labelGap(parseColour(shown), writtenColour(fill), scheme);

export const nearerTo = (target: Oklab, moved: Oklab, from: Oklab): number =>
  distance(from, target) - distance(moved, target);

const channelGap = (one: Srgb, two: Srgb): number =>
  Math.max(
    Math.abs(one.red - two.red),
    Math.abs(one.green - two.green),
    Math.abs(one.blue - two.blue),
  );

const pairGap = (scheme: Scheme, shown: AlphaColour, solid: Oklab): number => {
  const expected = alphaOf(scheme, oklabToSrgb(solid));
  const paper = ALPHA_PAPER[scheme];

  return (
    Math.max(
      channelGap(overPaper(shown, paper), overPaper(expected, paper)),
      Math.abs(shown.alpha - expected.alpha),
    ) * LEVELS
  );
};

export const alphaPairGap = (shown: string, solid: Oklab, scheme: Scheme): number =>
  pairGap(scheme, parseAlpha(shown), solid);

const alphaGapOf = (solids: ScaleReading, alphas: AlphaReading, scheme: Scheme): number =>
  max(
    solids.colours.map((solid, at) => {
      const shown = alphas.colours[at];

      return shown === undefined ? Infinity : pairGap(scheme, shown, solid);
    }),
  ) ?? Infinity;

export const alphaStepGap = (
  shown: string | undefined,
  base: string,
  scheme: Scheme,
  step: FittedStep,
): number =>
  shown === undefined
    ? Infinity
    : pairGap(scheme, parseAlpha(shown), scaleOf(SCALE_MODEL, scheme, writtenColour(base))[step]);

export const alphaGapToModel = (
  solids: readonly ScaleReading[],
  alphas: readonly AlphaReading[],
  scheme: Scheme,
): number =>
  max(
    solids.map((solid) => {
      const pair = alphas.find((entry) => entry.name === solid.name);

      return pair === undefined ? Infinity : alphaGapOf(solid, pair, scheme);
    }),
  ) ?? Infinity;

export const alphaOfScale = (
  readings: readonly AlphaReading[],
  name: string,
  step: number,
): AlphaColour => {
  const shown = readings.find((entry) => entry.name === name)?.colours[step - 1];

  if (shown === undefined) {
    throw new Error(`The scale ${name} shows no alpha step ${step}`);
  }

  return shown;
};
