import { clamp, round, sum } from 'lodash-es';
import {
  APCA,
  INK_DIFFERENCE,
  INK_RATIO,
  INK_RULE,
  LIGHTNESS_ROOT,
  SRGB_CURVE,
  WCAG,
} from './contrast.types.ts';
import type { LinearWeights } from './contrast.types.ts';
import { oklabToLinear } from './oklab.ts';
import { Scheme } from './scale.types.ts';
import type { Oklab } from './scale.types.ts';

interface MixReading {
  readonly ink: Oklab;
  readonly goal: number;
}

const weighed = (weights: LinearWeights, channels: readonly number[]): number =>
  sum(weights.map((weight, at) => weight * (channels[at] ?? 0)));

export const shownLinear = (colour: Oklab): number[] =>
  oklabToLinear(colour).map((channel) => clamp(channel, 0, 1));

const encoded = (linear: number): number =>
  Math.max(SRGB_CURVE.slope * linear ** (1 / SRGB_CURVE.gamma) - SRGB_CURVE.offset, 0);

const greyLightness = (channel: number): number =>
  ((channel + SRGB_CURVE.offset) / SRGB_CURVE.slope) ** (SRGB_CURVE.gamma / LIGHTNESS_ROOT);

export const wcagLuminance = (colour: Oklab): number => weighed(WCAG.weights, shownLinear(colour));

const apcaLuminance = (colour: Oklab): number =>
  weighed(
    APCA.weights,
    shownLinear(colour).map((channel) => encoded(channel) ** APCA.gamma),
  );

const apcaLightness = (colour: Oklab): number =>
  greyLightness(apcaLuminance(colour) ** (1 / APCA.gamma));

const wcagGoal = (fill: Oklab): number =>
  Math.max((wcagLuminance(fill) + WCAG.flare) / INK_RATIO - WCAG.flare, 0) ** (1 / LIGHTNESS_ROOT);

const apcaGoal = (scheme: Scheme, fill: Oklab): number => {
  const { back, text } = APCA.powers[scheme];
  const difference = scheme === Scheme.Light ? -INK_DIFFERENCE : INK_DIFFERENCE;
  const readable = Math.max(apcaLuminance(fill) ** back + difference, 0);

  return greyLightness(readable ** (1 / (text * APCA.gamma)));
};

const goalOf = (scheme: Scheme, fill: Oklab): number =>
  scheme === Scheme.Light
    ? Math.min(wcagGoal(fill), apcaGoal(scheme, fill))
    : apcaGoal(scheme, fill);

const moved = (scheme: Scheme, ink: Oklab, goal: number, gain: number): Oklab => {
  const missing = goal - apcaLightness(ink);
  const shift = scheme === Scheme.Light ? Math.min(missing, 0) : Math.max(missing, 0);

  return { ...ink, l: clamp(ink.l + gain * shift, 0, 1) };
};

const roundedMix = (ink: Oklab, goal: number, digits: number): MixReading => {
  const alpha = (1 + goal) / 2;
  const rounded = round(alpha, digits);
  const factor = rounded / alpha;

  return {
    ink: { l: ink.l * factor, a: ink.a * factor, b: ink.b * factor },
    goal: 2 * rounded - 1,
  };
};

export const inkOf = (scheme: Scheme, plain: Oklab, fill: Oklab, mixDigits?: number): Oklab => {
  const goal = goalOf(scheme, fill);

  const pass = (ink: Oklab, gain: number): Oklab => {
    const mix = mixDigits === undefined ? { ink, goal } : roundedMix(ink, goal, mixDigits);

    return moved(scheme, mix.ink, mix.goal, gain);
  };

  return pass(pass(plain, 1), INK_RULE.secondPass[scheme]);
};
