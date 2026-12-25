import { LineAxis } from '../../core/cell.types';
import {
  DrawingAnchorKind,
  type DrawingAnchor,
  type DrawingMark,
} from '../../core/drawings/drawing.types';
import { emuOfPixels } from '../../core/drawings/drawings';
import { isSlot } from '../../core/layout/fragments';
import {
  FragmentSlotKind,
  MeasureName,
  type Fragment,
  type FragmentPiece,
  type FragmentSlot,
} from '../../core/layout/fragments.types';

type PlaceName = LineAxis | MeasureName;

type PlaceValues = ReadonlyMap<PlaceName, readonly number[]>;

const markValues = (marks: readonly DrawingMark[]): [PlaceName, readonly number[]][] => [
  [LineAxis.Cols, marks.map((mark) => mark.col)],
  [LineAxis.Rows, marks.map((mark) => mark.row)],
  [MeasureName.ColOff, marks.map((mark) => emuOfPixels(mark.dx))],
  [MeasureName.RowOff, marks.map((mark) => emuOfPixels(mark.dy))],
];

const sizeValues = (width: number, height: number): [PlaceName, readonly number[]][] => [
  [MeasureName.Width, [emuOfPixels(width)]],
  [MeasureName.Height, [emuOfPixels(height)]],
];

const valuesOf = (anchor: DrawingAnchor): PlaceValues => {
  switch (anchor.kind) {
    case DrawingAnchorKind.Cells:
      return new Map(markValues([anchor.from, anchor.to]));
    case DrawingAnchorKind.Cell:
      return new Map([...markValues([anchor.from]), ...sizeValues(anchor.width, anchor.height)]);
    case DrawingAnchorKind.Point:
      return new Map([
        [MeasureName.X, [emuOfPixels(anchor.x)]],
        [MeasureName.Y, [emuOfPixels(anchor.y)]],
        ...sizeValues(anchor.width, anchor.height),
      ]);
  }
};

const placeNameOf = (slot: FragmentSlot): PlaceName | undefined => {
  if (slot.kind === FragmentSlotKind.Line) {
    return slot.axis;
  }
  return slot.kind === FragmentSlotKind.Measure ? slot.name : undefined;
};

const withValue = (slot: FragmentSlot, value: number): FragmentSlot => {
  if (slot.kind === FragmentSlotKind.Line) {
    return slot.line === value ? slot : { ...slot, line: value };
  }
  return slot.kind !== FragmentSlotKind.Measure || slot.value === value ? slot : { ...slot, value };
};

export const placedAnchor = (fragment: Fragment, anchor: DrawingAnchor): Fragment => {
  const values = valuesOf(anchor);
  const seen = new Map<PlaceName, number>();

  const placed = (piece: FragmentPiece): FragmentPiece => {
    if (typeof piece === 'string' || !isSlot(piece)) {
      return piece;
    }

    const name = placeNameOf(piece);

    if (name === undefined) {
      return piece;
    }

    const place = seen.get(name) ?? 0;
    const value = values.get(name)?.[place];

    seen.set(name, place + 1);
    return value === undefined ? piece : withValue(piece, value);
  };

  const pieces = fragment.pieces.map(placed);
  const known = [...values].every(([name, { length }]) => seen.get(name) === length);
  const same = pieces.every((piece, index) => piece === fragment.pieces[index]);

  return same || !known ? fragment : { ...fragment, pieces };
};
