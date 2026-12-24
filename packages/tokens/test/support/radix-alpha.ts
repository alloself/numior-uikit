import * as radix from '@radix-ui/colors';
import { range } from 'lodash-es';
import { Scheme } from '../../scale/scale.types.ts';
import type { AlphaColour, Srgb } from '../../scale/scale.types.ts';

export interface PublishedAlpha {
  readonly solid: Srgb;
  readonly alpha: AlphaColour;
}

type Palette = Readonly<Record<string, string>>;

const PALETTES: Readonly<Record<string, Palette>> = radix;
const ALPHA_SCALE = /^([a-z]+)(Dark)?A$/;
const HEX = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})([\da-f]{2})?$/i;
const STEPS = range(1, 13);
const BYTE = 255;
const OPAQUE = 'ff';

const colourOf = (hex: string | undefined): AlphaColour | undefined => {
  const [, red, green, blue, alpha = OPAQUE] = HEX.exec(hex ?? '') ?? [];

  if (red === undefined || green === undefined || blue === undefined) {
    return undefined;
  }

  return {
    red: Number.parseInt(red, 16) / BYTE,
    green: Number.parseInt(green, 16) / BYTE,
    blue: Number.parseInt(blue, 16) / BYTE,
    alpha: Number.parseInt(alpha, 16) / BYTE,
  };
};

const stepsOf = (name: string, solids: Palette, alphas: Palette): PublishedAlpha[] =>
  STEPS.reduce<PublishedAlpha[]>((found, step) => {
    const solid = colourOf(solids[`${name}${step}`]);
    const alpha = colourOf(alphas[`${name}A${step}`]);

    return solid === undefined || alpha === undefined ? found : [...found, { solid, alpha }];
  }, []);

export const publishedAlphas = (scheme: Scheme): PublishedAlpha[] =>
  Object.entries(PALETTES).flatMap(([exported, alphas]) => {
    const [, name, dark = ''] = ALPHA_SCALE.exec(exported) ?? [];
    const solids = name === undefined ? undefined : PALETTES[`${name}${dark}`];
    const ofScheme = (dark !== '') === (scheme === Scheme.Dark);

    return name === undefined || solids === undefined || !ofScheme
      ? []
      : stepsOf(name, solids, alphas);
  });
