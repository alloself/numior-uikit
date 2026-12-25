import type { NuiTableRanges } from '@numior/table';
import { LineAxis } from '../core';
import type { SheetCells } from './sheet.types';

export interface LineSpan {
  readonly first: number;
  readonly last: number;
}

export interface AxisPlace {
  readonly axis: LineAxis;
  readonly count: number;
  readonly across: number;
  readonly lineAt: (position: number) => number;
}

export const LINES_AT_ONCE = 20_000;

export const placeOf = (cells: SheetCells, axis: LineAxis): AxisPlace =>
  axis === LineAxis.Rows
    ? { axis, count: cells.source.rows, across: cells.source.cols, lineAt: cells.rowAt }
    : { axis, count: cells.source.cols, across: cells.source.rows, lineAt: cells.colAt };

export const wholeSpans = (ranges: NuiTableRanges, place: AxisPlace): LineSpan[] =>
  ranges.reduce<LineSpan[]>((spans, { from, to }) => {
    const rows = place.axis === LineAxis.Rows;
    const along = rows ? [from.row, to.row] : [from.col, to.col];
    const other = rows ? [from.col, to.col] : [from.row, to.row];
    const [start = 0, end = 0] = along.toSorted((a, b) => a - b);
    const [low = 0, high = 0] = other.toSorted((a, b) => a - b);

    if (low === 0 && high === place.across - 1) {
      spans.push({ first: start, last: end });
    }
    return spans;
  }, []);

const holds = (span: LineSpan, position: number): boolean =>
  position >= span.first && position <= span.last;

export const spansFor = (selected: readonly LineSpan[], position: number): readonly LineSpan[] =>
  selected.some((span) => holds(span, position)) ? selected : [{ first: position, last: position }];

export const coversAxis = (spans: readonly LineSpan[], place: AxisPlace): boolean =>
  spans.some((span) => span.first === 0 && span.last === place.count - 1);

export const linesIn = (spans: readonly LineSpan[]): number =>
  spans.reduce((total, span) => total + span.last - span.first + 1, 0);
