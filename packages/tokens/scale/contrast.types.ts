import { Scheme } from './scale.types.ts';

export type LinearWeights = readonly [red: number, green: number, blue: number];

export interface ApcaPowers {
  readonly back: number;
  readonly text: number;
}

export interface Apca {
  readonly weights: LinearWeights;
  readonly gamma: number;
  readonly scale: number;
  readonly offset: number;
  readonly powers: Readonly<Record<Scheme, ApcaPowers>>;
}

export interface Wcag {
  readonly weights: LinearWeights;
  readonly flare: number;
}

export interface Threshold {
  readonly least: number;
  readonly reserve: number;
}

export interface InkRule {
  readonly ratio: Threshold;
  readonly contrast: Threshold;
  readonly secondPass: Readonly<Record<Scheme, number>>;
}

export interface LabelRule {
  readonly whiteBelow: number;
  readonly tintFrom: number;
  readonly tintTo: number;
}

export const WCAG: Wcag = {
  weights: [0.2126, 0.7152, 0.0722],
  flare: 0.05,
};

export const APCA: Apca = {
  weights: [0.2126729, 0.7151522, 0.072175],
  gamma: 2.4,
  scale: 114,
  offset: 2.7,
  powers: {
    [Scheme.Light]: { back: 0.56, text: 0.57 },
    [Scheme.Dark]: { back: 0.65, text: 0.62 },
  },
};

export const SRGB_CURVE = { slope: 1.055, offset: 0.055, gamma: 2.4 } as const;

export const LIGHTNESS_ROOT = 3;

export const INK_RULE: InkRule = {
  ratio: { least: 4.5, reserve: 0.07 },
  contrast: { least: 60, reserve: 0.55 },
  secondPass: { [Scheme.Light]: 1.5, [Scheme.Dark]: 2 },
};

export const LABEL_LUMINANCE = 0.27 ** LIGHTNESS_ROOT;

export const LABEL_RULE: Readonly<Record<Scheme, LabelRule>> = {
  [Scheme.Light]: { whiteBelow: 0.415, tintFrom: 0.57, tintTo: 0.625 },
  [Scheme.Dark]: { whiteBelow: 0.3, tintFrom: 0.42, tintTo: 0.465 },
};

const aimOf = ({ least, reserve }: Threshold): number => least + reserve;

export const INK_RATIO = aimOf(INK_RULE.ratio);

export const INK_DIFFERENCE = (aimOf(INK_RULE.contrast) + APCA.offset) / APCA.scale;
