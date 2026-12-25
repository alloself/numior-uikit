import { drawingsInOrder } from '../../core/drawings/drawing-layers';
import type { DrawingSource, SheetDrawing } from '../../core/drawings/drawing.types';
import { isSlot } from '../../core/layout/fragments';
import type { Fragment, FragmentPiece, PartXml } from '../../core/layout/fragments.types';
import { UnreadPart } from '../read/read.types';
import { fragmentXml } from './fragment-xml';
import { placedAnchor } from './placed-anchor';

interface AnchorBlock {
  readonly pieces: FragmentPiece[];
  readonly anchors: Map<FragmentPiece, number>;
  text: string;
}

interface PlacedPieces {
  readonly place: number;
  readonly pieces: readonly FragmentPiece[];
}

interface Shown {
  readonly drawing: SheetDrawing;
  readonly place: number;
}

interface DrawnAnchors {
  readonly read: ReadonlySet<number>;
  readonly shown: ReadonlyMap<number, Shown>;
}

const TAGS = /<(\/?)[^>]*?(\/?)>/gu;

const SHAPE_ID = /<(?:[\w.-]+:)?cNvPr(?=\s)[^>]*?\sid="(\d+)"/gu;

const LAST_OFFICE_SHAPE = 1024;

const UNREAD_MARKS: ReadonlySet<string> = new Set(Object.values(UnreadPart));

const BEFORE_ALL = -1;

const isAnchor = (piece: FragmentPiece): piece is Fragment =>
  typeof piece !== 'string' && !isSlot(piece);

const isBalanced = (text: string): boolean => {
  let depth = 0;

  for (const [, closing, empty] of text.matchAll(TAGS)) {
    if (closing !== '') {
      depth -= 1;
    } else if (empty === '') {
      depth += 1;
    }
  }
  return depth === 0;
};

const emptyBlock = (): AnchorBlock => ({ pieces: [], anchors: new Map(), text: '' });

const blocksOf = (root: Fragment): readonly AnchorBlock[] => {
  const blocks: AnchorBlock[] = [];
  let block = emptyBlock();
  let anchor = 0;

  for (const piece of root.pieces) {
    block.pieces.push(piece);

    if (isAnchor(piece)) {
      block.anchors.set(piece, anchor);
      anchor += 1;
    } else if (typeof piece === 'string') {
      block.text += piece;
    }
    if (block.anchors.size === 0 || !isBalanced(block.text)) {
      continue;
    }

    blocks.push(block);
    block = emptyBlock();
  }
  return [...blocks, block];
};

const anchorsOf = (path: string, sources: readonly DrawingSource[]): ReadonlySet<number> =>
  sources.reduce((found, { part, anchor }) => {
    if (part === path) {
      found.add(anchor);
    }
    return found;
  }, new Set<number>());

const shownIn = (path: string, drawings: readonly SheetDrawing[]): ReadonlyMap<number, Shown> => {
  const shown = new Map<number, Shown>();

  drawings.forEach((drawing, place) => {
    if (drawing.source?.part !== path) {
      return;
    }

    shown.set(drawing.source.anchor, { drawing, place });
  });

  return shown;
};

const placedPieces = (
  { pieces, anchors }: AnchorBlock,
  { read, shown }: DrawnAnchors,
  first: Shown,
): readonly FragmentPiece[] =>
  pieces.reduce<FragmentPiece[]>((kept, piece) => {
    const index = anchors.get(piece);

    if (index === undefined || !isAnchor(piece)) {
      kept.push(piece);
      return kept;
    }

    const own = read.has(index) ? shown.get(index) : first;

    if (own !== undefined) {
      kept.push(placedAnchor(piece, own.drawing.anchor));
    }
    return kept;
  }, []);

const placedBlocks = (root: Fragment, drawn: DrawnAnchors): readonly PlacedPieces[] => {
  let place = BEFORE_ALL;

  return blocksOf(root).reduce<PlacedPieces[]>((found, block) => {
    const known = [...block.anchors.values()].filter((index) => drawn.read.has(index));
    const first = known.map((index) => drawn.shown.get(index)).find((own) => own !== undefined);

    if (first !== undefined) {
      place = first.place;
      found.push({ place, pieces: placedPieces(block, drawn, first) });
    } else if (known.length === 0) {
      found.push({ place, pieces: block.pieces });
    }
    return found;
  }, []);
};

const addedPieces = (
  drawings: readonly SheetDrawing[],
  fresh: ReadonlyMap<string, string>,
): readonly PlacedPieces[] =>
  drawings.reduce<PlacedPieces[]>((found, { id }, place) => {
    const xml = fresh.get(id);

    if (xml !== undefined) {
      found.push({ place, pieces: [xml] });
    }
    return found;
  }, []);

export const isUnread = ({ opaque }: PartXml): boolean =>
  opaque.some((mark) => UNREAD_MARKS.has(mark));

export const lastShapeIn = (part: PartXml | undefined): number =>
  part === undefined
    ? LAST_OFFICE_SHAPE
    : [...fragmentXml(part.root).matchAll(SHAPE_ID)].reduce(
        (last, [, id]) => Math.max(last, Number(id)),
        LAST_OFFICE_SHAPE,
      );

export const drawnRoot = (
  { path, root }: PartXml,
  sources: readonly DrawingSource[],
  drawings: readonly SheetDrawing[],
  fresh: ReadonlyMap<string, string>,
): Fragment => {
  const read = anchorsOf(path, sources);

  if (read.size === 0 && fresh.size === 0) {
    return root;
  }

  const ordered = drawingsInOrder(drawings);
  const placed = placedBlocks(root, { read, shown: shownIn(path, ordered) });

  const pieces = [...placed, ...addedPieces(ordered, fresh)]
    .toSorted((left, right) => left.place - right.place)
    .flatMap((block) => block.pieces);

  return pieces.length === root.pieces.length &&
    pieces.every((piece, index) => piece === root.pieces[index])
    ? root
    : { ...root, pieces };
};
