import type { SheetLayout } from '../layout/layout.types';
import type { SheetDrawing } from './drawing.types';

const PAGE_LAYER = 0;

const layerOf = (drawing: SheetDrawing): number => drawing.layer ?? PAGE_LAYER;

const inLayer = (layout: SheetLayout, id: string, layer: number): SheetLayout => ({
  ...layout,
  drawings: layout.drawings.map((drawing) => (drawing.id === id ? { ...drawing, layer } : drawing)),
});

const byFile = (left: SheetDrawing, right: SheetDrawing): number => {
  if (left.source === undefined || right.source === undefined) {
    return Number(left.source === undefined) - Number(right.source === undefined);
  }
  return (
    Number(left.source.part > right.source.part) - Number(left.source.part < right.source.part) ||
    left.source.anchor - right.source.anchor
  );
};

const byLayer = (left: SheetDrawing, right: SheetDrawing): number =>
  layerOf(left) - layerOf(right) || byFile(left, right);

const isInOrder = (drawings: readonly SheetDrawing[]): boolean =>
  drawings.every((drawing, index) => {
    const next = drawings[index + 1];

    return next === undefined || byLayer(drawing, next) <= 0;
  });

export const drawingsInOrder = (drawings: readonly SheetDrawing[]): readonly SheetDrawing[] =>
  isInOrder(drawings) ? drawings : drawings.toSorted(byLayer);

export const onTop = (drawings: readonly SheetDrawing[], drawing: SheetDrawing): SheetDrawing => {
  const last = drawingsInOrder(drawings).at(-1);

  return last === undefined ? drawing : { ...drawing, layer: layerOf(last) + 1 };
};

export const bringToFront = (layout: SheetLayout, id: string): SheetLayout => {
  const last = drawingsInOrder(layout.drawings).at(-1);

  return last === undefined || last.id === id ? layout : inLayer(layout, id, layerOf(last) + 1);
};

export const sendToBack = (layout: SheetLayout, id: string): SheetLayout => {
  const [first] = drawingsInOrder(layout.drawings);

  return first === undefined || first.id === id ? layout : inLayer(layout, id, layerOf(first) - 1);
};
