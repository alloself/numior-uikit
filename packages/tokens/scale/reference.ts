import {
  amber,
  amberDark,
  blue,
  blueDark,
  brown,
  brownDark,
  crimson,
  crimsonDark,
  cyan,
  cyanDark,
  grass,
  grassDark,
  green,
  greenDark,
  indigo,
  indigoDark,
  iris,
  irisDark,
  jade,
  jadeDark,
  lime,
  limeDark,
  mint,
  mintDark,
  orange,
  orangeDark,
  pink,
  pinkDark,
  plum,
  plumDark,
  purple,
  purpleDark,
  red,
  redDark,
  ruby,
  rubyDark,
  sky,
  skyDark,
  teal,
  tealDark,
  tomato,
  tomatoDark,
  violet,
  violetDark,
  yellow,
  yellowDark,
} from '@radix-ui/colors';
import { hexToOklab } from './oklab.ts';
import { Scheme } from './scale.types.ts';
import type { Oklab, Reference, ReferenceScale } from './scale.types.ts';

type Palette = Readonly<Record<string, string>>;

const BASE_STEP = 9;

const PALETTES: Readonly<Record<Scheme, Readonly<Record<string, Palette>>>> = {
  light: {
    tomato,
    red,
    ruby,
    crimson,
    pink,
    plum,
    purple,
    violet,
    iris,
    indigo,
    blue,
    cyan,
    teal,
    jade,
    green,
    grass,
    brown,
    orange,
    sky,
    mint,
    lime,
    yellow,
    amber,
  },
  dark: {
    tomato: tomatoDark,
    red: redDark,
    ruby: rubyDark,
    crimson: crimsonDark,
    pink: pinkDark,
    plum: plumDark,
    purple: purpleDark,
    violet: violetDark,
    iris: irisDark,
    indigo: indigoDark,
    blue: blueDark,
    cyan: cyanDark,
    teal: tealDark,
    jade: jadeDark,
    green: greenDark,
    grass: grassDark,
    brown: brownDark,
    orange: orangeDark,
    sky: skyDark,
    mint: mintDark,
    lime: limeDark,
    yellow: yellowDark,
    amber: amberDark,
  },
};

const stepOf = (name: string, palette: Palette, step: number): Oklab => {
  const hex = palette[`${name}${step}`];

  if (hex === undefined) {
    throw new Error(`The reference scale ${name} has no step ${step}`);
  }

  return hexToOklab(hex);
};

const scaleOf = (name: string, palette: Palette): ReferenceScale => ({
  name,
  base: stepOf(name, palette, BASE_STEP),
  steps: {
    1: stepOf(name, palette, 1),
    2: stepOf(name, palette, 2),
    3: stepOf(name, palette, 3),
    4: stepOf(name, palette, 4),
    5: stepOf(name, palette, 5),
    6: stepOf(name, palette, 6),
    7: stepOf(name, palette, 7),
    8: stepOf(name, palette, 8),
    11: stepOf(name, palette, 11),
    12: stepOf(name, palette, 12),
  },
});

const scalesOf = (scheme: Scheme): ReferenceScale[] =>
  Object.entries(PALETTES[scheme]).map(([name, palette]) => scaleOf(name, palette));

export const radixReference = (): Reference => ({
  light: scalesOf(Scheme.Light),
  dark: scalesOf(Scheme.Dark),
});
