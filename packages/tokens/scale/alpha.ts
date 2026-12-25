import { clamp, max } from 'lodash-es';
import { ALPHA_FLOOR, ALPHA_PAPER, SWITCH_GAIN, Scheme } from './scale.types.ts';
import type { AlphaColour, Srgb } from './scale.types.ts';

type ChannelPair = readonly [channel: number, paper: number];

const pairsOf = (colour: Srgb, paper: Srgb): ChannelPair[] => [
  [colour.red, paper.red],
  [colour.green, paper.green],
  [colour.blue, paper.blue],
];

const mostOf = (
  colour: Srgb,
  paper: Srgb,
  shareOf: (channel: number, paper: number) => number,
): number => max(pairsOf(colour, paper).map((pair) => shareOf(...pair))) ?? 0;

const coverOf = (scheme: Scheme, solid: Srgb, paper: Srgb): number => {
  const fall = mostOf(solid, paper, (channel, under) => 1 - channel / under);

  if (scheme === Scheme.Light) {
    return fall;
  }

  const rise = mostOf(solid, paper, (channel, under) => (channel - under) / (1 - under));

  return Math.max(rise, Math.min(fall, 1 - SWITCH_GAIN * rise));
};

const lifted = (channel: number, paper: number, share: number): number =>
  paper + (channel - paper) / share;

export const alphaOf = (scheme: Scheme, solid: Srgb, paper = ALPHA_PAPER[scheme]): AlphaColour => {
  const alpha = clamp(coverOf(scheme, solid, paper), 0, 1);
  const share = Math.max(alpha, ALPHA_FLOOR);

  return {
    red: lifted(solid.red, paper.red, share),
    green: lifted(solid.green, paper.green, share),
    blue: lifted(solid.blue, paper.blue, share),
    alpha,
  };
};

const laid = (channel: number, paper: number, alpha: number): number =>
  clamp(channel, 0, 1) * alpha + paper * (1 - alpha);

export const overPaper = (colour: AlphaColour, paper: Srgb): Srgb => ({
  red: laid(colour.red, paper.red, colour.alpha),
  green: laid(colour.green, paper.green, colour.alpha),
  blue: laid(colour.blue, paper.blue, colour.alpha),
});
