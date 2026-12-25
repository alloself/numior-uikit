import type { SheetLayout } from '../layout/layout.types';
import {
  DrawingKind,
  type DrawingAnchor,
  type SheetChart,
  type SheetDrawing,
} from './drawing.types';

const withDrawing = (
  layout: SheetLayout,
  id: string,
  change: (drawing: SheetDrawing) => SheetDrawing,
): SheetLayout => ({
  ...layout,
  drawings: layout.drawings.map((drawing) => (drawing.id === id ? change(drawing) : drawing)),
});

export const canEditDrawing = (layout: SheetLayout, drawing: SheetDrawing): boolean =>
  drawing.source === undefined || layout.parts.some((part) => part.path === drawing.source?.part);

export const placeDrawing = (layout: SheetLayout, id: string, anchor: DrawingAnchor): SheetLayout =>
  withDrawing(layout, id, (drawing) => ({ ...drawing, anchor }));

export const changeChart = (layout: SheetLayout, id: string, chart: SheetChart): SheetLayout =>
  withDrawing(layout, id, (drawing) =>
    drawing.content.kind === DrawingKind.Chart
      ? { ...drawing, content: { ...drawing.content, chart, rewrite: true } }
      : drawing,
  );

export const removeDrawing = (layout: SheetLayout, id: string): SheetLayout => ({
  ...layout,
  drawings: layout.drawings.filter((drawing) => drawing.id !== id),
});
