import { describe, expect, it } from 'vite-plus/test';
import {
  anchorOf,
  cellInColumn,
  cellInRow,
  consecutiveRuns,
  createMergeIndex,
  expandToMerges,
  keepSpans,
  leaveMerge,
  leaveMergeBy,
  mergeSpans,
  pieceOf,
  spansLines,
} from '../src/table/table-merges';
import type { TableMergeSlot } from '../src/table/table.types';

const BOUNDS = { rows: 200, cols: 8 };

const range = (top: number, start: number, bottom: number, end: number) => ({
  from: { row: top, col: start },
  to: { row: bottom, col: end },
});

const MERGES = [range(1, 1, 3, 2), range(5, 0, 5, 7), range(40, 3, 120, 3)];

const SLOTS: readonly TableMergeSlot[] = [
  { key: 'a', pane: 'start', col: 0 },
  { key: 'b', pane: 'start', col: 1, edge: true },
  { key: 'c', pane: 'centre', col: 2 },
  { key: 'f', pane: 'centre', col: 5 },
  { key: 'g', pane: 'centre', col: 6, tail: true },
  { key: 'trail', pane: 'centre', col: undefined },
  { key: 'h', pane: 'end', col: 7 },
];

const geometry = {
  rowOffset: (position: number): number => position * 40,
  colOffset: (col: number): number => col * 100,
  lastRow: BOUNDS.rows - 1,
  room: { width: 700, height: 600 },
};

describe('table merges', () => {
  it('finds the merge of a cell and the merges that cross a band of rows', () => {
    const index = createMergeIndex(MERGES, BOUNDS);

    expect(index.size).toBe(3);
    expect(index.at(2, 2)).toEqual({ top: 1, bottom: 3, start: 1, end: 2 });
    expect(index.at(2, 3)).toBeUndefined();
    expect(index.at(100, 3)).toEqual({ top: 40, bottom: 120, start: 3, end: 3 });
    expect(index.within(4, 39).map((merge) => merge.top)).toEqual([5]);
    expect(index.within(60, 70).map((merge) => merge.top)).toEqual([40]);
    expect(index.within(130, 199)).toEqual([]);
  });

  it('finds a merge over a million rows, one beside it and one in the last row', () => {
    const bounds = { rows: 1_048_576, cols: 8 };

    const index = createMergeIndex(
      [range(0, 2, 1_048_575, 3), range(4, 0, 5, 1), range(1_048_575, 0, 1_048_575, 1)],
      bounds,
    );

    const crossing = createMergeIndex(
      [range(0, 2, 1_048_575, 3), range(700_000, 0, 700_000, 7)],
      bounds,
    );

    expect(index.at(900_000, 3)).toEqual({ top: 0, bottom: 1_048_575, start: 2, end: 3 });
    expect(index.at(900_000, 4)).toBeUndefined();
    expect(index.within(0, 1_048_575).map((merge) => merge.start)).toEqual([2, 0, 0]);
    expect(index.within(500, 540).map((merge) => merge.start)).toEqual([2]);
    expect([index.size, crossing.size]).toEqual([3, 1]);
  });

  it('drops single cells, clips merges to the table and keeps the first of two that overlap', () => {
    const index = createMergeIndex(
      [range(0, 0, 0, 0), range(2, 2, 3, 3), range(3, 3, 4, 4), range(198, 6, 400, 12)],
      BOUNDS,
    );

    expect(index.size).toBe(2);
    expect(index.at(4, 4)).toBeUndefined();
    expect(index.at(199, 7)).toEqual({ top: 198, bottom: 199, start: 6, end: 7 });
  });

  it('grows a range until it holds every merge it touches and keeps its moving corner', () => {
    const index = createMergeIndex([...MERGES, range(3, 3, 4, 4)], BOUNDS);

    expect(expandToMerges(index, range(0, 0, 0, 0), BOUNDS)).toEqual(range(0, 0, 0, 0));
    expect(expandToMerges(index, range(2, 2, 2, 2), BOUNDS)).toEqual(range(1, 1, 3, 2));
    expect(expandToMerges(index, range(2, 2, 3, 3), BOUNDS)).toEqual(range(1, 1, 4, 4));
    expect(expandToMerges(index, range(4, 4, 2, 2), BOUNDS)).toEqual(range(4, 4, 1, 1));
    expect(expandToMerges(index, range(4, 6, 5, 6), BOUNDS)).toEqual(range(1, 0, 5, 7));
  });

  it('leaves whole rows and whole columns as they are, whatever merges they cross', () => {
    const index = createMergeIndex(MERGES, BOUNDS);

    expect(spansLines(range(2, 0, 2, 7), BOUNDS)).toBe(true);
    expect(spansLines(range(199, 3, 0, 3), BOUNDS)).toBe(true);
    expect(spansLines(range(2, 0, 2, 6), BOUNDS)).toBe(false);
    expect(expandToMerges(index, range(2, 0, 2, 7), BOUNDS)).toEqual(range(2, 0, 2, 7));
    expect(expandToMerges(index, range(0, 2, 199, 2), BOUNDS)).toEqual(range(0, 2, 199, 2));
    expect(consecutiveRuns([3, 10, 11, 12, 40])).toEqual([[3], [10, 11, 12], [40]]);
    expect(consecutiveRuns([])).toEqual([]);
  });

  it('names the anchor of a merged cell and leaves a merge from its far edge', () => {
    const index = createMergeIndex(MERGES, BOUNDS);

    expect(anchorOf(index, { row: 3, col: 2 })).toEqual({ row: 1, col: 1 });
    expect(anchorOf(index, { row: 0, col: 2 })).toEqual({ row: 0, col: 2 });
    expect(leaveMerge(index, { row: 2, col: 1 }, 'ArrowRight', false)).toEqual({ row: 2, col: 2 });
    expect(leaveMerge(index, { row: 2, col: 2 }, 'ArrowLeft', false)).toEqual({ row: 2, col: 1 });
    expect(leaveMerge(index, { row: 2, col: 1 }, 'ArrowLeft', true)).toEqual({ row: 2, col: 2 });
    expect(leaveMerge(index, { row: 2, col: 2 }, 'ArrowDown', false)).toEqual({ row: 3, col: 2 });
    expect(leaveMerge(index, { row: 2, col: 2 }, 'ArrowUp', false)).toEqual({ row: 1, col: 2 });
    expect(leaveMerge(index, { row: 2, col: 2 }, 'Home', false)).toEqual({ row: 2, col: 2 });
    expect(leaveMergeBy(index, { row: 1, col: 1 }, 'down')).toEqual({ row: 3, col: 1 });
    expect(leaveMergeBy(index, { row: 1, col: 1 }, 'next')).toEqual({ row: 1, col: 2 });
    expect(leaveMergeBy(index, { row: 3, col: 2 }, 'up')).toEqual({ row: 1, col: 2 });
    expect(leaveMergeBy(index, { row: 3, col: 2 }, 'previous')).toEqual({ row: 3, col: 1 });
    expect(leaveMergeBy(index, { row: 3, col: 2 }, 'stay')).toEqual({ row: 3, col: 2 });
  });

  it('splits a merge into one piece per pane and per run of neighbouring columns', () => {
    const index = createMergeIndex(MERGES, BOUNDS);
    const merges = index.within(0, 9);
    const { spans, pieces } = mergeSpans(merges, [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]], SLOTS, geometry);

    const lead = {
      kind: 'lead',
      row: 1,
      anchor: { row: 1, col: 1 },
      rows: 3,
      cols: 2,
      span: 1,
      tail: false,
      width: 200,
    };

    expect(spans.get(1)?.get('b')).toEqual({
      ...lead,
      col: 1,
      rowspan: 3,
      colspan: 1,
      edge: true,
      x: 0,
      y: 0,
      height: 120,
    });

    expect(spans.get(1)?.get('c')).toEqual({
      ...lead,
      col: 2,
      rowspan: 3,
      colspan: 1,
      edge: false,
      x: 100,
      y: 0,
      height: 120,
    });

    expect(spans.get(2)?.get('b')).toEqual({ kind: 'covered' });
    expect(spans.get(3)?.get('c')).toEqual({ kind: 'covered' });
    expect(spans.get(1)?.get('a')).toBeUndefined();
    expect([...(spans.get(5)?.keys() ?? [])]).toEqual(['a', 'b', 'c', 'f', 'g', 'h']);

    expect(spans.get(5)?.get('a')).toMatchObject({
      kind: 'lead',
      span: 2,
      edge: true,
      tail: false,
    });

    expect(spans.get(5)?.get('c')).toMatchObject({
      kind: 'lead',
      colspan: 1,
      span: 1,
      edge: false,
      tail: false,
      x: 200,
      width: 800,
    });

    expect(spans.get(5)?.get('f')).toMatchObject({
      kind: 'lead',
      colspan: 2,
      span: 2,
      edge: false,
      tail: true,
      x: 500,
      width: 800,
    });

    expect(spans.get(5)?.get('g')).toEqual({ kind: 'covered' });
    expect(spans.get(5)?.get('trail')).toBeUndefined();
    expect(spans.get(5)?.get('h')).toMatchObject({ kind: 'lead', colspan: 1, x: 700 });

    const across = index.at(5, 0);

    expect(across === undefined ? undefined : pieces.get(across)).toEqual([
      { top: 5, bottom: 5, start: 0, end: 1 },
      { top: 5, bottom: 5, start: 2, end: 2 },
      { top: 5, bottom: 5, start: 5, end: 6 },
      { top: 5, bottom: 5, start: 7, end: 7 },
    ]);

    const square = index.at(2, 2);
    const parts = square === undefined ? undefined : pieces.get(square);

    expect(parts).toEqual([
      { top: 1, bottom: 3, start: 1, end: 1 },
      { top: 1, bottom: 3, start: 2, end: 2 },
    ]);

    expect(pieceOf(parts, { row: 3, col: 2 })).toEqual({ top: 1, bottom: 3, start: 2, end: 2 });
    expect(pieceOf(parts, { row: 4, col: 2 })).toBeUndefined();
  });

  it('continues a tall merge from the first row of the window and from a row held outside it', () => {
    const index = createMergeIndex(MERGES, BOUNDS);
    const held: TableMergeSlot = { key: 'd', pane: 'centre', col: 3 };
    const slots = [...SLOTS.slice(0, 3), held, ...SLOTS.slice(3)];
    const { spans } = mergeSpans(index.within(60, 70), [[45], [60, 61, 62]], slots, geometry);

    expect(spans.get(45)?.get('d')).toMatchObject({
      kind: 'lead',
      row: 45,
      rowspan: 1,
      y: 200,
      height: 3240,
    });

    expect(spans.get(60)?.get('d')).toMatchObject({
      kind: 'lead',
      row: 60,
      rowspan: 3,
      y: 800,
      anchor: { row: 40, col: 3 },
    });

    expect(spans.get(61)?.get('d')).toEqual({ kind: 'covered' });
    expect(spans.get(63)).toBeUndefined();
  });

  it('gives the text of a merge over every row the place of the first screen', () => {
    const index = createMergeIndex([range(0, 0, 199, 0), range(0, 1, 198, 1)], BOUNDS);
    const { spans } = mergeSpans(index.within(0, 9), [[0, 1, 2]], SLOTS, geometry);

    expect(spans.get(0)?.get('a')).toMatchObject({ kind: 'lead', rows: 200, height: 600 });
    expect(spans.get(0)?.get('b')).toMatchObject({ kind: 'lead', rows: 199, height: 7960 });
  });

  it('gives the text of a merge over every row its full height until the window is measured', () => {
    const index = createMergeIndex([range(0, 0, 199, 0)], BOUNDS);

    const { spans } = mergeSpans(index.within(0, 9), [[0, 1, 2]], SLOTS, {
      ...geometry,
      room: { width: 0, height: 0 },
    });

    expect(spans.get(0)?.get('a')).toMatchObject({ kind: 'lead', height: 8000 });
  });

  it('gives the text of an endless merge the place of the first screen', () => {
    const bounds = { rows: 1_048_576, cols: 16_384 };
    const down = createMergeIndex([range(2, 0, 1_048_575, 1)], bounds);
    const across = createMergeIndex([range(3, 0, 3, 16_383)], bounds);
    const sheet = { ...geometry, lastRow: bounds.rows - 1 };
    const column = mergeSpans(down.within(0, 9), [[2, 3]], SLOTS, sheet).spans;
    const row = mergeSpans(across.within(0, 9), [[2, 3]], SLOTS, sheet).spans;

    expect(column.get(2)?.get('a')).toMatchObject({ kind: 'lead', height: 600, width: 200 });
    expect(row.get(3)?.get('a')).toMatchObject({ kind: 'lead', height: 40, width: 700 });
  });

  it('finds the cell of a line that no merge from another line covers', () => {
    const index = createMergeIndex([range(0, 1, 199, 2), range(3, 0, 5, 0)], BOUNDS);
    const banded = createMergeIndex([range(0, 0, 1, 7), range(8, 0, 9, 7)], BOUNDS);

    expect(cellInRow(index, { row: 2, col: 1 }, BOUNDS)).toEqual({ row: 2, col: 0 });
    expect(cellInRow(index, { row: 4, col: 1 }, BOUNDS)).toEqual({ row: 4, col: 3 });
    expect(cellInRow(index, { row: 4, col: 5 }, BOUNDS)).toEqual({ row: 4, col: 5 });
    expect(cellInRow(index, { row: 3, col: 0 }, BOUNDS)).toEqual({ row: 3, col: 0 });
    expect(cellInRow(banded, { row: 9, col: 4 }, BOUNDS)).toEqual({ row: 9, col: 4 });
    expect(cellInColumn(banded, { row: 8, col: 5 }, BOUNDS)).toEqual({ row: 2, col: 5 });
    expect(cellInColumn(banded, { row: 8, col: 0 }, BOUNDS)).toEqual({ row: 8, col: 0 });
  });

  it('keeps the spans of a row by identity while the window moves past it unchanged', () => {
    const index = createMergeIndex(MERGES, BOUNDS);
    const before = mergeSpans(index.within(0, 9), [[0, 1, 2, 3, 4, 5]], SLOTS, geometry).spans;
    const moved = mergeSpans(index.within(0, 9), [[2, 3, 4, 5, 6]], SLOTS, geometry).spans;
    const kept = keepSpans(moved, before);

    expect(kept.get(5)).toBe(before.get(5));
    expect(kept.get(3)).toBe(before.get(3));
    expect(kept.get(2)).toBe(moved.get(2));
    expect(kept.get(2)).not.toBe(before.get(2));
    expect(kept.get(1)).toBeUndefined();
    expect(keepSpans(moved, undefined)).toBe(moved);
  });
});
