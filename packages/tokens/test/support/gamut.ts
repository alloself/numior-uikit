import { clamp, sum } from 'lodash-es';
import { distance, linearToOklab } from '../../scale/oklab.ts';
import type { Oklab } from '../../scale/scale.types.ts';

const HUE_STEP = 3;
const LIGHTNESS_STEPS = [0.3, 0.42, 0.5, 0.55, 0.6, 0.65, 0.7, 0.76, 0.8, 0.85, 0.9, 0.95];
const CHROMA_STEPS = [0.005, 0.02, 0.05, 0.08, 0.12, 0.16, 0.2, 0.24, 0.28, 0.32];
const GAMUT_SLACK = 0.0005;
const HALF_TURN = 180;
const LUMINANCE = [0.2126729, 0.7151522, 0.072175] as const;
const TOE_END = 0.008856;
const TOE_SLOPE = 903.3;

export const fromOklch = (lightness: number, chroma: number, hue: number): Oklab => ({
  l: lightness,
  a: chroma * Math.cos((hue * Math.PI) / HALF_TURN),
  b: chroma * Math.sin((hue * Math.PI) / HALF_TURN),
});

const linearOf = (colour: Oklab): [number, number, number] => {
  const long = (colour.l + 0.3963377774 * colour.a + 0.2158037573 * colour.b) ** 3;
  const medium = (colour.l - 0.1055613458 * colour.a - 0.0638541728 * colour.b) ** 3;
  const short = (colour.l - 0.0894841775 * colour.a - 1.291485548 * colour.b) ** 3;

  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ];
};

const inSrgb = (colour: Oklab): boolean =>
  linearOf(colour).every((channel) => channel >= -GAMUT_SLACK && channel <= 1 + GAMUT_SLACK);

export const srgbExcess = (colour: Oklab): number => {
  const [red, green, blue] = linearOf(colour);

  return distance(colour, linearToOklab(clamp(red, 0, 1), clamp(green, 0, 1), clamp(blue, 0, 1)));
};

export const shownLightness = (colour: Oklab): number => {
  const luminance = sum(
    linearOf(colour).map((channel, at) => clamp(channel, 0, 1) * (LUMINANCE[at] ?? 0)),
  );

  return luminance <= TOE_END ? TOE_SLOPE * luminance : 116 * Math.cbrt(luminance) - 16;
};

export const gamutBases = (): Oklab[] =>
  Array.from({ length: 360 / HUE_STEP }, (_, turn) => turn * HUE_STEP).flatMap((hue) =>
    LIGHTNESS_STEPS.flatMap((lightness) =>
      CHROMA_STEPS.reduce<Oklab[]>((kept, chroma) => {
        const base = fromOklch(lightness, chroma, hue);

        return inSrgb(base) ? [...kept, base] : kept;
      }, []),
    ),
  );

export const sampleBases = (every: number): Oklab[] =>
  gamutBases().reduce<Oklab[]>(
    (kept, base, index) => (index % every === 0 ? [...kept, base] : kept),
    [],
  );

export const greyBases = (): Oklab[] =>
  [0, 0.2, 0.6, 1].map((lightness) => fromOklch(lightness, 0, 0));

export const hueTurn = (one: Oklab, two: Oklab): number => {
  const turn = ((Math.atan2(one.b, one.a) - Math.atan2(two.b, two.a)) * HALF_TURN) / Math.PI;

  return Math.abs(((((turn + HALF_TURN) % 360) + 360) % 360) - HALF_TURN);
};
