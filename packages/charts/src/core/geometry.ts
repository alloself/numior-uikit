import type { Box } from './chart.types';

export const FULL_TURN = Math.PI * 2;

export const holds = (
  box: Box | undefined,
  { x, y }: { readonly x: number; readonly y: number },
): boolean =>
  box === undefined ||
  (x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height);

export const hundredths = (value: number): number => Math.round(value * 100) / 100;

export const fixed = (value: number): string => String(hundredths(value));
