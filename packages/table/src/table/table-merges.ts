import { boxOf, type RangeBounds, type RangeBox } from './table-ranges';
import {
  MergeSide,
  TableCellSpanKind,
  type NuiTableEditMove,
  type NuiTableRange,
  type NuiTableCellPosition,
  type TableCellSpan,
  type TableMergeLayout,
  type TableMergePiece,
  type TableMergeSlot,
  type TableRowSpan,
} from './table.types';
import { Key } from '@numior/primitives';

export interface TableMergeIndex {
  readonly size: number;
  at(row: number, col: number): RangeBox | undefined;
  within(top: number, bottom: number): readonly RangeBox[];
}

export interface MergeGeometry {
  readonly rowOffset: (position: number) => number;
  readonly colOffset: (col: number) => number;
  readonly lastRow: number;
  readonly room: { readonly width: number; readonly height: number };
}

interface Segment {
  readonly first: number;
  readonly last: number;
}

const BLOCK = 32;

const TALL_BLOCKS = 64;

const WIDE_COLUMNS = 256;

const blockOf = (row: number): number => Math.floor(row / BLOCK);

const holds = (box: RangeBox, row: number, col: number): boolean =>
  row >= box.top && row <= box.bottom && col >= box.start && col <= box.end;

const crosses = (a: RangeBox, b: RangeBox): boolean =>
  a.top <= b.bottom && b.top <= a.bottom && a.start <= b.end && b.start <= a.end;

const clipped = (box: RangeBox, bounds: RangeBounds): RangeBox => ({
  top: Math.max(0, box.top),
  bottom: Math.min(bounds.rows - 1, box.bottom),
  start: Math.max(0, box.start),
  end: Math.min(bounds.cols - 1, box.end),
});

const spansCells = (box: RangeBox): boolean =>
  box.bottom >= box.top && box.end >= box.start && (box.bottom > box.top || box.end > box.start);

const isTall = (box: RangeBox): boolean => blockOf(box.bottom) - blockOf(box.top) >= TALL_BLOCKS;

const crossesRows = (box: RangeBox, top: number, bottom: number): boolean =>
  box.top <= bottom && box.bottom >= top;

export const createMergeIndex = (
  merges: readonly NuiTableRange[],
  bounds: RangeBounds,
): TableMergeIndex => {
  const blocks = new Map<number, RangeBox[]>();
  const tall: RangeBox[] = [];
  let size = 0;

  const inBlocks = (first: number, last: number, visit: (box: RangeBox) => void): void => {
    if (last - first > blocks.size) {
      blocks.forEach((boxes) => {
        boxes.forEach(visit);
      });

      return;
    }

    for (let block = first; block <= last; block += 1) {
      blocks.get(block)?.forEach(visit);
    }
  };

  const within = (top: number, bottom: number): RangeBox[] => {
    const found = new Set<RangeBox>();

    const add = (box: RangeBox): void => {
      if (!crossesRows(box, top, bottom)) {
        return;
      }

      found.add(box);
    };

    tall.forEach(add);
    inBlocks(blockOf(top), blockOf(bottom), add);
    return [...found];
  };

  const keep = (box: RangeBox): void => {
    size += 1;

    if (isTall(box)) {
      tall.push(box);
      return;
    }

    for (let block = blockOf(box.top); block <= blockOf(box.bottom); block += 1) {
      const boxes = blocks.get(block);

      if (boxes === undefined) {
        blocks.set(block, [box]);
      } else {
        boxes.push(box);
      }
    }
  };

  for (const merge of merges) {
    const box = clipped(boxOf(merge), bounds);

    if (!spansCells(box) || within(box.top, box.bottom).some((other) => crosses(other, box))) {
      continue;
    }

    keep(box);
  }

  return {
    size,
    at: (row, col) =>
      blocks.get(blockOf(row))?.find((box) => holds(box, row, col)) ??
      tall.find((box) => holds(box, row, col)),
    within,
  };
};

const grown = (box: RangeBox, hits: readonly RangeBox[]): RangeBox =>
  hits.reduce<RangeBox>(
    (sum, hit) => ({
      top: Math.min(sum.top, hit.top),
      bottom: Math.max(sum.bottom, hit.bottom),
      start: Math.min(sum.start, hit.start),
      end: Math.max(sum.end, hit.end),
    }),
    box,
  );

const sameBox = (a: RangeBox, b: RangeBox): boolean =>
  a.top === b.top && a.bottom === b.bottom && a.start === b.start && a.end === b.end;

const boxWithMerges = (index: TableMergeIndex, box: RangeBox): RangeBox => {
  const next = grown(
    box,
    index.within(box.top, box.bottom).filter((merge) => crosses(merge, box)),
  );

  return sameBox(next, box) ? box : boxWithMerges(index, next);
};

export const spansLines = (range: NuiTableRange, bounds: RangeBounds): boolean => {
  const box = boxOf(range);

  return (
    (box.start === 0 && box.end >= bounds.cols - 1) ||
    (box.top === 0 && box.bottom >= bounds.rows - 1)
  );
};

export const expandToMerges = (
  index: TableMergeIndex,
  range: NuiTableRange,
  bounds: RangeBounds,
): NuiTableRange => {
  const box = boxOf(range);
  const full = index.size === 0 || spansLines(range, bounds) ? box : boxWithMerges(index, box);

  if (full === box) {
    return range;
  }
  const down = range.to.row >= range.from.row;
  const forward = range.to.col >= range.from.col;

  return {
    from: { row: down ? full.top : full.bottom, col: forward ? full.start : full.end },
    to: { row: down ? full.bottom : full.top, col: forward ? full.end : full.start },
  };
};

export const anchorOf = (
  index: TableMergeIndex,
  position: NuiTableCellPosition,
): NuiTableCellPosition => {
  const merge = index.at(position.row, position.col);

  return merge === undefined ? position : { row: merge.top, col: merge.start };
};

const firstOwn = (
  wanted: number,
  count: number,
  foreignEnd: (place: number) => number | undefined,
): number => {
  if (foreignEnd(wanted) === undefined) {
    return wanted;
  }

  let place = 0;

  while (place < count) {
    const end = foreignEnd(place);

    if (end === undefined) {
      return place;
    }
    place = end + 1;
  }
  return wanted;
};

export const cellInRow = (
  index: TableMergeIndex,
  { row, col }: NuiTableCellPosition,
  bounds: RangeBounds,
): NuiTableCellPosition => ({
  row,
  col: firstOwn(col, bounds.cols, (place) => {
    const merge = index.at(row, place);

    return merge === undefined || merge.top === row ? undefined : merge.end;
  }),
});

export const cellInColumn = (
  index: TableMergeIndex,
  { row, col }: NuiTableCellPosition,
  bounds: RangeBounds,
): NuiTableCellPosition => ({
  row: firstOwn(row, bounds.rows, (place) => {
    const merge = index.at(place, col);

    return merge === undefined || merge.start === col ? undefined : merge.bottom;
  }),
  col,
});

const MOVE_SIDES: Readonly<Record<NuiTableEditMove, MergeSide | undefined>> = {
  down: 'bottom',
  up: 'top',
  next: 'end',
  previous: 'start',
  stay: undefined,
  fill: undefined,
  blur: undefined,
};

const sideOfKey = (key: string, rtl: boolean): MergeSide | undefined => {
  switch (key) {
    case Key.ArrowDown:
      return 'bottom';
    case Key.ArrowUp:
      return 'top';
    case Key.ArrowRight:
      return rtl ? 'start' : 'end';
    case Key.ArrowLeft:
      return rtl ? 'end' : 'start';
    default:
      return undefined;
  }
};

const edgeOf = (
  merge: RangeBox,
  from: NuiTableCellPosition,
  side: MergeSide,
): NuiTableCellPosition => {
  switch (side) {
    case MergeSide.Bottom:
      return { row: merge.bottom, col: from.col };
    case MergeSide.Top:
      return { row: merge.top, col: from.col };
    case MergeSide.End:
      return { row: from.row, col: merge.end };
    case MergeSide.Start:
      return { row: from.row, col: merge.start };
  }
};

const toEdge = (
  index: TableMergeIndex,
  from: NuiTableCellPosition,
  side: MergeSide | undefined,
): NuiTableCellPosition => {
  const merge = index.at(from.row, from.col);

  return merge === undefined || side === undefined ? from : edgeOf(merge, from, side);
};

export const leaveMerge = (
  index: TableMergeIndex,
  from: NuiTableCellPosition,
  key: string,
  rtl: boolean,
): NuiTableCellPosition => toEdge(index, from, sideOfKey(key, rtl));

export const leaveMergeBy = (
  index: TableMergeIndex,
  from: NuiTableCellPosition,
  move: NuiTableEditMove,
): NuiTableCellPosition => toEdge(index, from, MOVE_SIDES[move]);

export const consecutiveRuns = (positions: readonly number[], edge = 0): number[][] => {
  const runs: number[][] = [];

  for (const position of positions) {
    const run = runs.at(-1);

    if (run !== undefined && run.at(-1) === position - 1 && position !== edge) {
      run.push(position);
    } else {
      runs.push([position]);
    }
  }
  return runs;
};

const rowSegments = (merge: RangeBox, runs: readonly (readonly number[])[]): Segment[] => {
  const isInside = (row: number): boolean => row >= merge.top && row <= merge.bottom;

  return runs.flatMap((run) => {
    const first = run.find(isInside);
    const last = run.findLast(isInside);

    return first === undefined || last === undefined ? [] : [{ first, last }];
  });
};

const followsSlot = (previous: TableMergeSlot | undefined, slot: TableMergeSlot): boolean =>
  previous !== undefined &&
  previous.pane === slot.pane &&
  previous.col !== undefined &&
  slot.col !== undefined &&
  previous.col + 1 === slot.col;

const slotSegments = (merge: RangeBox, slots: readonly TableMergeSlot[]): Segment[] =>
  slots.reduce<Segment[]>((segments, slot, at) => {
    if (slot.col === undefined || slot.col < merge.start || slot.col > merge.end) {
      return segments;
    }
    const open = segments.at(-1);

    if (open !== undefined && open.last === at - 1 && followsSlot(slots[at - 1], slot)) {
      segments[segments.length - 1] = { first: open.first, last: at };
      return segments;
    }
    segments.push({ first: at, last: at });
    return segments;
  }, []);

const COVERED: TableCellSpan = { kind: 'covered' };

const colOf = (slots: readonly TableMergeSlot[], at: number, fallback: number): number =>
  slots[at]?.col ?? fallback;

const within = (size: number, room: number): number => (room > 0 ? Math.min(size, room) : size);

const textHeight = (merge: RangeBox, geometry: MergeGeometry): number => {
  const height = geometry.rowOffset(merge.bottom + 1) - geometry.rowOffset(merge.top);
  const spansEveryRow = merge.top === 0 && merge.bottom === geometry.lastRow;

  return spansEveryRow || isTall(merge) ? within(height, geometry.room.height) : height;
};

const textWidth = (merge: RangeBox, geometry: MergeGeometry): number => {
  const width = geometry.colOffset(merge.end + 1) - geometry.colOffset(merge.start);

  return merge.end - merge.start >= WIDE_COLUMNS ? within(width, geometry.room.width) : width;
};

export const mergeSpans = (
  merges: readonly RangeBox[],
  runs: readonly (readonly number[])[],
  slots: readonly TableMergeSlot[],
  geometry: MergeGeometry,
): TableMergeLayout<RangeBox> => {
  const spans = new Map<number, Map<string, TableCellSpan>>();
  const pieces = new Map<RangeBox, TableMergePiece[]>();

  const put = (row: number, key: string, span: TableCellSpan): void => {
    const cells = spans.get(row) ?? new Map<string, TableCellSpan>();

    cells.set(key, span);
    spans.set(row, cells);
  };

  const cover = (rows: Segment, cols: Segment): void => {
    for (let row = rows.first; row <= rows.last; row += 1) {
      for (let at = cols.first; at <= cols.last; at += 1) {
        put(row, slots[at]?.key ?? '', COVERED);
      }
    }
  };

  for (const merge of merges) {
    const left = geometry.colOffset(merge.start);
    const top = geometry.rowOffset(merge.top);
    const height = textHeight(merge, geometry);
    const width = textWidth(merge, geometry);
    const found: TableMergePiece[] = [];

    for (const rows of rowSegments(merge, runs)) {
      for (const cols of slotSegments(merge, slots)) {
        const start = colOf(slots, cols.first, merge.start);
        const end = colOf(slots, cols.last, merge.end);
        const covered = slots.slice(cols.first, cols.last + 1);

        cover(rows, cols);

        put(rows.first, slots[cols.first]?.key ?? '', {
          kind: 'lead',
          row: rows.first,
          col: start,
          rowspan: rows.last - rows.first + 1,
          colspan: cols.last - cols.first + 1,
          span: end - start + 1,
          anchor: { row: merge.top, col: merge.start },
          rows: merge.bottom - merge.top + 1,
          cols: merge.end - merge.start + 1,
          edge: covered.some((slot) => slot.edge === true),
          tail: covered.some((slot) => slot.tail === true),
          x: geometry.colOffset(start) - left,
          y: geometry.rowOffset(rows.first) - top,
          width,
          height,
        });

        found.push({ top: rows.first, bottom: rows.last, start, end });
      }
    }
    pieces.set(merge, found);
  }
  return { spans, pieces };
};

const LEAD_FIELDS = [
  'row',
  'col',
  'rowspan',
  'colspan',
  'span',
  'rows',
  'cols',
  'edge',
  'tail',
  'x',
  'y',
  'width',
  'height',
] as const;

const sameSpan = (a: TableCellSpan, b: TableCellSpan | undefined): boolean => {
  if (b === undefined || a.kind !== b.kind) {
    return false;
  }
  if (a.kind === TableCellSpanKind.Covered || b.kind === TableCellSpanKind.Covered) {
    return true;
  }
  return (
    a.anchor.row === b.anchor.row &&
    a.anchor.col === b.anchor.col &&
    LEAD_FIELDS.every((field) => a[field] === b[field])
  );
};

const sameRowSpans = (a: TableRowSpan, b: TableRowSpan): boolean =>
  a.size === b.size && [...a].every(([key, span]) => sameSpan(span, b.get(key)));

export const keepSpans = (
  next: ReadonlyMap<number, TableRowSpan>,
  previous: ReadonlyMap<number, TableRowSpan> | undefined,
): ReadonlyMap<number, TableRowSpan> =>
  previous === undefined
    ? next
    : new Map(
        [...next].map(([row, spans]) => {
          const before = previous.get(row);

          return [row, before !== undefined && sameRowSpans(spans, before) ? before : spans];
        }),
      );

export const pieceOf = (
  pieces: readonly TableMergePiece[] | undefined,
  position: NuiTableCellPosition,
): TableMergePiece | undefined =>
  pieces?.find(
    (piece) =>
      position.row >= piece.top &&
      position.row <= piece.bottom &&
      position.col >= piece.start &&
      position.col <= piece.end,
  );
