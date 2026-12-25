export type Scheme = (typeof Scheme)[keyof typeof Scheme];

export type Term = (typeof Term)[keyof typeof Term];

export type Channel = (typeof Channel)[keyof typeof Channel];

export type Paper = (typeof Paper)[keyof typeof Paper];

export type Tone = (typeof Tone)[keyof typeof Tone];

export type LabelTone = (typeof LabelTone)[keyof typeof LabelTone];

export type SoftState = (typeof SoftState)[keyof typeof SoftState];

export type NeutralKey = (typeof NeutralKey)[keyof typeof NeutralKey];

export type Axis = (typeof Axis)[keyof typeof Axis];

export type FillState = (typeof FillState)[keyof typeof FillState];

export type FormulaStep = (typeof FORMULA_STEPS)[number];

export type TextStep = (typeof TEXT_STEPS)[number];

export type MixedStep = (typeof MIXED_STEPS)[number];

export type ShiftedStep = typeof SHIFTED_STEP;

export type PolynomialStep = FormulaStep | ShiftedStep;

export type FittedStep = FormulaStep | MixedStep | ShiftedStep;

export type ScaleStep = FittedStep | typeof BASE_STEP;

export type MixSource = FormulaStep | Paper;

export interface Oklab {
  readonly l: number;
  readonly a: number;
  readonly b: number;
}

export interface Srgb {
  readonly red: number;
  readonly green: number;
  readonly blue: number;
}

export interface AlphaColour extends Srgb {
  readonly alpha: number;
}

export interface Range {
  readonly min: number;
  readonly max: number;
}

export type TermValues = Readonly<Record<Term, number>>;

export type TermWeights = Readonly<Partial<TermValues>>;

export type StepFormula = Readonly<Record<Channel, TermWeights>>;

export type MixShares = Readonly<Partial<Record<MixSource, number>>>;

export type MixSources = Readonly<Record<MixSource, Oklab>>;

export interface BaseBounds {
  readonly chromaFloor: number;
  readonly lightness: Range;
  readonly chroma: Range;
}

export type SchemeFormulas = Readonly<Record<FormulaStep, StepFormula>>;

export interface SchemeModel {
  readonly formulas: SchemeFormulas;
  readonly shift: StepFormula;
  readonly mixes: Readonly<Record<MixedStep, MixShares>>;
}

export interface LadderStep {
  readonly lightness: number;
  readonly along: number;
  readonly across: number;
}

export type GreyLadder = Readonly<Record<FittedStep, LadderStep>>;

export interface ScaleModel {
  readonly base: BaseBounds;
  readonly schemes: Readonly<Record<Scheme, SchemeModel>>;
  readonly grey: Readonly<Record<Scheme, GreyLadder>>;
}

export interface BaseFeatures {
  readonly lightness: number;
  readonly reach: number;
  readonly u: number;
  readonly v: number;
  readonly terms: TermValues;
}

export type ScaleSteps = Readonly<Record<FittedStep, Oklab>>;

export interface ReferenceScale {
  readonly name: string;
  readonly base: Oklab;
  readonly steps: ScaleSteps;
}

export type Reference = Readonly<Record<Scheme, readonly ReferenceScale[]>>;

export type WholeSteps = Readonly<Record<ScaleStep, Oklab>>;

export interface Neighbour {
  readonly grey: boolean;
  readonly steps: WholeSteps;
  readonly closest: Oklab;
  readonly gap: number;
}

export interface BaseGrid {
  readonly lightness: readonly number[];
  readonly chroma: readonly number[];
  readonly hues: number;
  readonly offset: number;
}

export interface Observation {
  readonly scale: ReferenceScale;
  readonly weight: number;
  readonly features: BaseFeatures;
}

export interface MixObservation {
  readonly scale: ReferenceScale;
  readonly sources: MixSources;
}

export interface MixPart {
  readonly source: MixSource;
  readonly share: number;
}

export interface Sample {
  readonly row: readonly number[];
  readonly target: number;
  readonly weight: number;
}

export interface Declaration {
  readonly name: string;
  readonly value: string;
}

export interface AccentRules {
  readonly primary: readonly Declaration[];
  readonly otherScales: readonly Declaration[];
  readonly primaryLabel: readonly Declaration[];
}

export interface ScaleSheet {
  readonly registered: readonly string[];
  readonly shared: readonly Declaration[];
  readonly schemes: Readonly<Record<Scheme, readonly Declaration[]>>;
  readonly accent: AccentRules;
  readonly neutrals: readonly Declaration[];
  readonly neutralKeys: readonly Declaration[];
  readonly states: readonly Declaration[];
  readonly softs: readonly Declaration[];
  readonly alphas: readonly Declaration[];
}

export type StateColours = Readonly<Record<FillState, Oklab>>;

export const Scheme = { Light: 'light', Dark: 'dark' } as const;

export const FillState = { Hover: 'hover', Pressed: 'pressed' } as const;

export const Term = {
  One: 'one',
  Cos1: 'cos1',
  Sin1: 'sin1',
  Cos2: 'cos2',
  Sin2: 'sin2',
  Cos3: 'cos3',
  Sin3: 'sin3',
  Light: 'light',
  Chroma: 'chroma',
} as const;

export const Channel = { Lightness: 'lightness', Along: 'along', Across: 'across' } as const;

export const Paper = { White: 'white', Black: 'black' } as const;

export const Tone = {
  Primary: 'primary',
  Success: 'success',
  Warning: 'warning',
  Error: 'error',
  Info: 'info',
} as const;

export const LabelTone = { ...Tone, Secondary: 'secondary', Neutral: 'neutral' } as const;

export const SoftState = { Rest: 'soft', Hover: 'soft-hover', Pressed: 'soft-pressed' } as const;

export const NeutralKey = {
  Foreground: 'foreground',
  MutedForeground: 'muted-foreground',
  Border: 'border',
  FieldBorder: 'border-field',
  StrongBorder: 'border-strong',
} as const;

export const Axis = { L: 'l', A: 'a', B: 'b' } as const;

export const GREY = 'gray';

export const SRGB_CHANNELS = ['r', 'g', 'b'] as const;

export const TEXT_STEPS = [11, 12] as const;

export const FORMULA_STEPS = [5, 8, 11, 12] as const;

export const MIXED_STEPS = [1, 2, 3, 4, 6, 7] as const;

export const SHIFTED_STEP = 10;

export const BASE_STEP = 9;

export const TEXT_STEP_GAP = 0.03;

export const INK_STEP = 11;

export const INK_FILL_STEP = 5;

export const ALPHA_PAPER: Readonly<Record<Scheme, Srgb>> = {
  light: { red: 1, green: 1, blue: 1 },
  dark: { red: 24 / 255, green: 24 / 255, blue: 27 / 255 },
};

export const ALPHA_FLOOR = 0.0001;

export const SWITCH_GAIN = 1_000_000_000;

export const CHROMA_SCALE = 2;

export const MIDDLE_LIGHTNESS = 0.5;

export const STATE_ROOM = { min: 0.2, max: 0.96 } as const;

export const TURNED_STEP = { rise: 0.03, offset: 0.1 } as const;

export const SOFT_STEP = 5;

export const SOFT_SHARE = { rest: 43, hover: 72 } as const;

export const NEUTRAL_STEPS: Readonly<Record<NeutralKey, FittedStep>> = {
  foreground: 12,
  'muted-foreground': 11,
  border: 6,
  'border-field': 7,
  'border-strong': 8,
};

export const PRESSED_STEP = 0.06;

export const PRESSED_TINT = 0.24;
