import type { Oklab } from './scale.types.ts';

const LINEAR_KNEE = 0.04045;

const linear = (channel: number): number => {
  const value = channel / 255;

  return value <= LINEAR_KNEE ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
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

export const hexToOklab = (hex: string): Oklab => {
  const packed = Number.parseInt(hex.slice(1), 16);

  return linearToOklab(
    linear(Math.floor(packed / 65536)),
    linear(Math.floor(packed / 256) % 256),
    linear(packed % 256),
  );
};

export const chromaOf = (colour: Oklab): number => Math.hypot(colour.a, colour.b);

export const distance = (one: Oklab, two: Oklab): number =>
  Math.hypot(one.l - two.l, one.a - two.a, one.b - two.b);
