import { clamp, max, min } from 'lodash-es';
import { ALPHA_FLOOR, ALPHA_PAPER, SWITCH_GAIN, Scheme } from './scale.types.ts';
import type { AlphaColour, Srgb } from './scale.types.ts';

const channelsOf = (colour: Srgb): number[] => [colour.red, colour.green, colour.blue];

const coverOf = (scheme: Scheme, solid: Srgb): number => {
  const paper = ALPHA_PAPER[scheme];
  const fall = paper - (min(channelsOf(solid)) ?? 0);

  if (scheme === Scheme.Light) {
    return fall;
  }

  const rise = (max(channelsOf(solid)) ?? 0) - paper;

  return Math.max(rise / (1 - paper), Math.min(fall / paper, 1 - SWITCH_GAIN * rise));
};

const lifted = (channel: number, paper: number, share: number): number =>
  paper + (channel - paper) / share;

export const alphaOf = (scheme: Scheme, solid: Srgb): AlphaColour => {
  const paper = ALPHA_PAPER[scheme];
  const alpha = clamp(coverOf(scheme, solid), 0, 1);
  const share = Math.max(alpha, ALPHA_FLOOR);

  return {
    red: lifted(solid.red, paper, share),
    green: lifted(solid.green, paper, share),
    blue: lifted(solid.blue, paper, share),
    alpha,
  };
};

const laid = (channel: number, paper: number, alpha: number): number =>
  clamp(channel, 0, 1) * alpha + paper * (1 - alpha);

export const overPaper = (scheme: Scheme, colour: AlphaColour): Srgb => {
  const paper = ALPHA_PAPER[scheme];

  return {
    red: laid(colour.red, paper, colour.alpha),
    green: laid(colour.green, paper, colour.alpha),
    blue: laid(colour.blue, paper, colour.alpha),
  };
};
