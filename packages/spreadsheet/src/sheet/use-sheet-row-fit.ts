import type { NuiTableRowFit, NuiTableSpan } from '@numior/table';
import { LineAxis, type Sheet } from '../core';
import { layoutStepOf } from './sheet-layout-step';
import {
  LINES_AT_ONCE,
  coversAxis,
  linesIn,
  placeOf,
  spansFor,
  wholeSpans,
  type LineSpan,
} from './sheet-line-spans';
import { autofitRows, rowsFitted, type RowFit } from './sheet-row-fit';
import {
  NuiSpreadsheetRefusalReason,
  type SheetCells,
  type SheetLineSizesOptions,
} from './sheet.types';

export interface SheetRowFit {
  readonly fitHeight: (event: NuiTableRowFit) => void;
  readonly fitRows: () => void;
}

interface RowFitScreen {
  readonly shown: () => NuiTableSpan | undefined;
  readonly forget: () => void;
}

interface RowsOpen {
  readonly sheet: Sheet;
  readonly cells: SheetCells;
}

const usedRows = (sheet: Sheet): LineSpan[] => {
  let last = Math.max(sheet.cells.usedRange()?.bottom ?? -1, sheet.decorations.lastRow());

  sheet.layout.rows.forEach((row, { style }) => {
    last = style === undefined ? last : Math.max(last, row);
  });

  return last < 0 ? [] : [{ first: 0, last }];
};

const linesOf = ({ sheet, cells }: RowsOpen, spans: readonly LineSpan[]): readonly LineSpan[] =>
  coversAxis(spans, placeOf(cells, LineAxis.Rows))
    ? usedRows(sheet)
    : spans.map((span) => ({ first: cells.rowAt(span.first), last: cells.rowAt(span.last) }));

export const useSheetRowFit = (
  options: SheetLineSizesOptions,
  screen: RowFitScreen,
): SheetRowFit => {
  const opened = (): RowsOpen | undefined => {
    const sheet = options.sheet();
    const cells = options.cells();

    return sheet === undefined || cells === undefined || options.readonly()
      ? undefined
      : { sheet, cells };
  };

  const told = (fit: RowFit): void => {
    const texts = options.messages.value;

    if (fit.skipped.length > 0) {
      options.notify(texts.heightsFittedPartly);
      return;
    }

    options.announce(fit.filled ? texts.heightsFitted : texts.heightsReset);
  };

  const fit = (rows: RowsOpen, spans: readonly LineSpan[]): void => {
    const { sheet, cells } = rows;
    const whole = coversAxis(spans, placeOf(cells, LineAxis.Rows));
    const shown = screen.shown();

    if (!whole && linesIn(spans) > LINES_AT_ONCE) {
      options.refuse(
        NuiSpreadsheetRefusalReason.LinesTooMany,
        options.messages.value.linesTooMany({ limit: LINES_AT_ONCE }),
      );

      return;
    }

    const found = autofitRows(
      {
        book: options.book(),
        sheet,
        cells,
        near:
          shown === undefined
            ? undefined
            : { first: cells.rowAt(shown.start), last: cells.rowAt(shown.end) },
        whole,
        wrappedSizes: options.wrappedSizes,
      },
      linesOf(rows, spans),
    );

    const step = layoutStepOf(sheet, rowsFitted(sheet.layout, whole, found));

    if (step !== undefined && !options.editing.apply([step])) {
      return;
    }

    screen.forget();
    told(found);
  };

  return {
    fitHeight: (event) => {
      const rows = opened();

      if (rows === undefined) {
        return;
      }

      event.preventDefault();

      const selected = wholeSpans(options.ranges(), placeOf(rows.cells, LineAxis.Rows));

      fit(rows, spansFor(selected, Number(event.key)));
    },
    fitRows: () => {
      const rows = opened();

      if (rows === undefined) {
        return;
      }

      fit(
        rows,
        options.ranges().map(({ from, to }) => ({
          first: Math.min(from.row, to.row),
          last: Math.max(from.row, to.row),
        })),
      );
    },
  };
};
