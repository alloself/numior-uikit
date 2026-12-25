import type { ShownDrawing } from './drawings.types';

export const nameOf = (shown: ShownDrawing): string =>
  shown.drawing.name === '' ? shown.label : shown.drawing.name;
