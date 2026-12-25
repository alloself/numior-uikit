import { readFileSync } from 'node:fs';
import { accentSelectors } from '../../scale/css.ts';
import { Scheme, Tone } from '../../scale/scale.types.ts';
import type { Declaration, Oklab } from '../../scale/scale.types.ts';
import { fromOklch } from '../../scale/oklab.ts';

const SOURCE = new URL('../../src/', import.meta.url);
const TONES: readonly Tone[] = Object.values(Tone);
const OKLCH = String.raw`oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)`;

const KIT_COLOUR = new RegExp(
  String.raw`--color-(?:${TONES.join('|')}):\s*light-dark\(\s*${OKLCH},\s*${OKLCH}\s*\)`,
  'g',
);

const GREY_COLOUR = new RegExp(String.raw`--color-gray:\s*${OKLCH}`);
const SPACE = /\s+/g;
const OPENED = /\(\s+/g;
const CLOSED = /\s+\)/g;
const THEME_BASE = /@theme static\s*\{([^}]*)\}/g;
const THEME_COMPUTED = /@theme reference\s*\{([^}]*)\}/g;
const DECLARATION = /(--[\w-]+):\s*([^;]+);/g;
const DARK_OFFSET = 3;

export const spaced = (text: string): string =>
  text.replace(SPACE, ' ').replace(OPENED, '(').replace(CLOSED, ')').trim();

export const sourceOf = (name: string): string => readFileSync(new URL(name, SOURCE), 'utf8');

const themeKeysIn = (blocks: RegExp): Map<string, string> =>
  new Map(
    Array.from(sourceOf('theme.css').matchAll(blocks), ([, block = '']) => block).flatMap((block) =>
      Array.from(block.matchAll(DECLARATION), ([, name = '', value = '']): [string, string] => [
        name,
        spaced(value),
      ]),
    ),
  );

export const baseThemeKeys = (): Map<string, string> => themeKeysIn(THEME_BASE);

export const computedThemeKeys = (): Map<string, string> => themeKeysIn(THEME_COMPUTED);

export const missingKeys = (
  keys: ReadonlyMap<string, string>,
  declarations: readonly Declaration[],
): string[] =>
  declarations.reduce<string[]>(
    (missing, { name, value }) =>
      keys.get(name) === spaced(value) ? missing : [...missing, `${name}: ${value};`],
    [],
  );

export const kitColours = (scheme: Scheme): Oklab[] => {
  const accents = sourceOf('accents.css');
  const at = scheme === Scheme.Dark ? DARK_OFFSET : 0;

  const colours = Array.from(`${sourceOf('theme.css')}${accents}`.matchAll(KIT_COLOUR), (match) =>
    fromOklch(Number(match[at + 1]), Number(match[at + 2]), Number(match[at + 3])),
  );

  if (colours.length !== TONES.length + accentSelectors(accents).length) {
    throw new Error(`Read ${colours.length} kit colours from the theme and the accents`);
  }

  return colours;
};

export const kitGrey = (): Oklab => {
  const [, lightness, chroma, hue] = GREY_COLOUR.exec(sourceOf('theme.css')) ?? [];

  if (lightness === undefined) {
    throw new Error('The theme has no grey colour for the scale');
  }

  return fromOklch(Number(lightness), Number(chroma), Number(hue));
};
