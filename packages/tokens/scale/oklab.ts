import type { Oklab, Srgb } from './scale.types.ts';

export const WHITE: Oklab = { l: 1, a: 0, b: 0 };

export const BLACK: Oklab = { l: 0, a: 0, b: 0 };

const ENCODED_KNEE = 0.04045;
const LINEAR_KNEE = 0.0031308;
const GAMUT_SLACK = 0.0005;

const decoded = (channel: number): number => {
  const size = Math.abs(channel);

  return (
    Math.sign(channel) * (size <= ENCODED_KNEE ? size / 12.92 : ((size + 0.055) / 1.055) ** 2.4)
  );
};

const encoded = (channel: number): number => {
  const size = Math.abs(channel);

  return (
    Math.sign(channel) * (size <= LINEAR_KNEE ? 12.92 * size : 1.055 * size ** (1 / 2.4) - 0.055)
  );
};

export const linearToOklab = (red: number, green: number, blue: number): Oklab => {
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);

  return {
    l: 0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    a: 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    b: 0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
  };
};

export const oklabToLinear = (colour: Oklab): [number, number, number] => {
  const long = (colour.l + 0.3963377774 * colour.a + 0.2158037573 * colour.b) ** 3;
  const medium = (colour.l - 0.1055613458 * colour.a - 0.0638541728 * colour.b) ** 3;
  const short = (colour.l - 0.0894841775 * colour.a - 1.291485548 * colour.b) ** 3;

  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ];
};

export const oklabToSrgb = (colour: Oklab): Srgb => {
  const [red, green, blue] = oklabToLinear(colour);

  return { red: encoded(red), green: encoded(green), blue: encoded(blue) };
};

export const srgbToOklab = (colour: Srgb): Oklab =>
  linearToOklab(decoded(colour.red), decoded(colour.green), decoded(colour.blue));

export const hexToOklab = (hex: string): Oklab => {
  const packed = Number.parseInt(hex.slice(1), 16);

  return srgbToOklab({
    red: Math.floor(packed / 65536) / 255,
    green: (Math.floor(packed / 256) % 256) / 255,
    blue: (packed % 256) / 255,
  });
};

export const inSrgb = (colour: Oklab): boolean =>
  oklabToLinear(colour).every((channel) => channel >= -GAMUT_SLACK && channel <= 1 + GAMUT_SLACK);

export const fromOklch = (lightness: number, chroma: number, hue: number): Oklab => ({
  l: lightness,
  a: chroma * Math.cos((hue * Math.PI) / 180),
  b: chroma * Math.sin((hue * Math.PI) / 180),
});

export const chromaOf = (colour: Oklab): number => Math.hypot(colour.a, colour.b);

export const distance = (one: Oklab, two: Oklab): number =>
  Math.hypot(one.l - two.l, one.a - two.a, one.b - two.b);
