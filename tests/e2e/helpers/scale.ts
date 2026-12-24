import { max } from 'lodash-es';
import { SCALE_MODEL } from '../../../packages/tokens/scale/model.ts';
import { distance, hexToOklab } from '../../../packages/tokens/scale/oklab.ts';
import { greyScaleOf, scaleOf, statesOf } from '../../../packages/tokens/scale/predict.ts';
import { GREY } from '../../../packages/tokens/scale/scale.types.ts';
import type {
  FillState,
  FittedStep,
  Oklab,
  ScaleSteps,
  Scheme,
} from '../../../packages/tokens/scale/scale.types.ts';

export interface ScaleReading {
  readonly name: string;
  readonly colours: readonly Oklab[];
}

const OKLAB = /^oklab\((-?[\d.e-]+) (-?[\d.e-]+) (-?[\d.e-]+)\)$/;
const OKLCH = /^oklch\((-?[\d.e-]+) (-?[\d.e-]+) (-?[\d.e-]+)\)$/;
const HEX = /^#[\da-f]{6}$/i;
const SHOWN_STEPS: readonly FittedStep[] = [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12];
const BASE_AT = 8;
const HALF_TURN = 180;

export const parseColour = (text: string): Oklab => {
  const [, l, a, b] = OKLAB.exec(text) ?? [];

  if (l !== undefined && a !== undefined && b !== undefined) {
    return { l: Number(l), a: Number(a), b: Number(b) };
  }

  const [, lightness, chroma, hue] = OKLCH.exec(text) ?? [];

  if (lightness === undefined || chroma === undefined || hue === undefined) {
    throw new Error(`The colour is neither oklab() nor oklch(): ${text}`);
  }

  return {
    l: Number(lightness),
    a: Number(chroma) * Math.cos((Number(hue) * Math.PI) / HALF_TURN),
    b: Number(chroma) * Math.sin((Number(hue) * Math.PI) / HALF_TURN),
  };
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
    : scaleOf(SCALE_MODEL, scheme, baseOf(reading));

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

export const stateGap = (shown: Oklab, base: Oklab, scheme: Scheme, state: FillState): number =>
  distance(shown, statesOf(SCALE_MODEL, scheme, base)[state]);

export const nearerTo = (target: Oklab, moved: Oklab, from: Oklab): number =>
  distance(from, target) - distance(moved, target);
