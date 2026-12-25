import { Key } from '@numior/primitives';
import type { NuiTableDraft, NuiTableRange } from '@numior/table';
import { useEventListener } from '@vueuse/core';
import { computed, shallowRef } from 'vue';
import {
  followLines,
  formatRange,
  referenceSpans,
  retarget,
  sheetsText,
  shiftOffset,
  spannedSheets,
  toggleAnchors,
  type LineChange,
  type ReferenceSpan,
  type Sheet,
  type TextShift,
  type Workbook,
} from '../core';
import { draggedRange, type ReferenceDrag } from './reference-drag';
import type {
  FormulaSegment,
  FrameGrip,
  ReferenceFrame,
  SheetCells,
  SheetReferences,
  SheetReferencesOptions,
} from './sheet.types';
import {
  caretFieldIn,
  placeCaretIn,
  placeSelectionIn,
  type CaretField,
  type CaretSelection,
} from './sheet-caret';

interface LastPick {
  readonly text: string;
  readonly start: number;
  readonly end: number;
}

interface WaitingLines {
  readonly lines: readonly LineChange[];
  readonly sheet: string;
}

interface GripSession extends ReferenceDrag {
  readonly text: string;
  readonly span: ReferenceSpan;
  readonly caret: number | undefined;
}

const TONES = 8;

const PRIMARY_BUTTON = 0;

const FORMULA_START = '=';

const OPERAND_BEFORE = new Set(['=', '(', '+', '-', '*', '/', '^', '&', '<', '>', ',', ';', ':']);

const textOf = (value: unknown): string => (typeof value === 'string' ? value : '');

const spanKey = (span: ReferenceSpan): string =>
  `${sheetsText(span.sheet ?? '').toLowerCase()}!${formatRange(span.range)}`;

const tonesOf = (spans: readonly ReferenceSpan[]): number[] => {
  const known = new Map<string, number>();

  return spans.map((span) => {
    const key = spanKey(span);
    const tone = known.get(key) ?? (known.size % TONES) + 1;

    known.set(key, tone);
    return tone;
  });
};

const segmentsOf = (text: string, spans: readonly ReferenceSpan[]): FormulaSegment[] => {
  const tones = tonesOf(spans);

  const { parts, at } = spans.reduce<{ parts: FormulaSegment[]; at: number }>(
    (built, span, index) => ({
      parts: [
        ...built.parts,
        { key: `t${String(built.at)}`, text: text.slice(built.at, span.start), tone: undefined },
        {
          key: `r${String(span.start)}`,
          text: text.slice(span.start, span.end),
          tone: tones[index],
        },
      ],
      at: span.end,
    }),
    { parts: [], at: 0 },
  );

  return [...parts, { key: `t${String(at)}`, text: text.slice(at), tone: undefined }].filter(
    (part) => part.text !== '',
  );
};

const onThisSheet = (span: ReferenceSpan, sheet: Sheet, book: Workbook): boolean => {
  if (typeof span.sheet === 'object') {
    return spannedSheets(book, span.sheet).includes(sheet);
  }
  return !span.external && (span.sheet === undefined || book.sheet(span.sheet) === sheet);
};

const frameOf = (cells: SheetCells, span: ReferenceSpan, tone: number): ReferenceFrame => {
  const range = cells.tableRangeOf(span.range);

  return {
    key: String(span.start),
    span,
    range,
    tone,
    firstRow: Math.min(range.from.row, range.to.row) === 0,
    firstCol: Math.min(range.from.col, range.to.col) === 0,
  };
};

const referenceText = (cells: SheetCells, range: NuiTableRange): string =>
  formatRange(cells.rangeOf(range));

const spanAtCaret = (spans: readonly ReferenceSpan[], caret: number): ReferenceSpan | undefined =>
  spans.find((span) => span.start <= caret && caret <= span.end) ??
  spans.findLast((span) => span.end <= caret);

export const useSheetReferences = (options: SheetReferencesOptions): SheetReferences => {
  const { editing } = options;

  let lastPick: LastPick | undefined;

  let session: GripSession | undefined;

  let composing = false;

  let waiting: WaitingLines | undefined;

  const dragging = shallowRef(false);

  const draftText = computed(() => textOf(editing.draft.value?.value));

  const shownText = computed(() => options.text());

  const spans = computed(() =>
    shownText.value.startsWith(FORMULA_START)
      ? referenceSpans(shownText.value, options.locale().formulas)
      : [],
  );

  const segments = computed(() => segmentsOf(shownText.value, spans.value));

  const frames = computed((): ReferenceFrame[] => {
    const cells = options.cells();
    const sheet = options.sheet();
    const tones = tonesOf(spans.value);

    if (cells === undefined || sheet === undefined) {
      return [];
    }
    return spans.value.flatMap((span, index) =>
      onThisSheet(span, sheet, options.book()) ? [frameOf(cells, span, tones[index] ?? 1)] : [],
    );
  });

  const caretField = (): CaretField | undefined =>
    caretFieldIn(options.root.value, options.nameField.value);

  const caretOf = (text: string): number =>
    Math.min(caretField()?.selectionEnd ?? text.length, text.length);

  const continuesPick = (text: string, caret: number): boolean =>
    lastPick !== undefined && lastPick.text === text && lastPick.end === caret;

  const write = (draft: NuiTableDraft, text: string, caret: number): void => {
    editing.setDraft({ ...draft, value: text });
    void placeCaretIn(options.root.value, options.nameField.value, caret);
  };

  const picking = (draft: NuiTableDraft): boolean => {
    const text = textOf(draft.value);
    const caret = caretOf(text);
    const before = text.slice(0, caret).trimEnd().at(-1);

    return (
      text.startsWith(FORMULA_START) &&
      (continuesPick(text, caret) || (before !== undefined && OPERAND_BEFORE.has(before)))
    );
  };

  const onPick = (range: NuiTableRange): void => {
    const draft = editing.draft.value;
    const cells = options.cells();

    if (draft === undefined || cells === undefined) {
      return;
    }

    const text = textOf(draft.value);
    const caret = caretOf(text);
    const from = continuesPick(text, caret) && lastPick !== undefined ? lastPick.start : caret;
    const reference = referenceText(cells, range);
    const next = `${text.slice(0, from)}${reference}${text.slice(caret)}`;

    lastPick = { text: next, start: from, end: from + reference.length };
    write(draft, next, lastPick.end);
  };

  const onKeydown = (event: KeyboardEvent): void => {
    const draft = editing.draft.value;
    const text = draftText.value;
    const span = spanAtCaret(spans.value, caretOf(text));

    if (
      event.key !== Key.F4 ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      draft === undefined ||
      caretField() === undefined ||
      span === undefined
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();

    const toggled = toggleAnchors(text, span);

    lastPick = { text: toggled.text, start: span.start, end: toggled.end };
    write(draft, toggled.text, toggled.end);
  };

  const onGripDown = (event: PointerEvent, frame: ReferenceFrame, grip: FrameGrip): void => {
    const draft = editing.draft.value;
    const grab = options.table.value?.cellFromPoint(event.clientX, event.clientY);

    if (event.button !== PRIMARY_BUTTON || draft === undefined || grab === undefined) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    options.root.value?.setPointerCapture(event.pointerId);

    session = {
      grip,
      range: frame.span.range,
      origin: frame.range,
      grab,
      text: textOf(draft.value),
      span: frame.span,
      caret: undefined,
    };

    dragging.value = true;
  };

  const dragTo = (x: number, y: number): void => {
    const current = session;
    const cells = options.cells();
    const draft = editing.draft.value;
    const cell = options.table.value?.cellNear(x, y);

    if (current === undefined || cells === undefined || draft === undefined || cell === undefined) {
      return;
    }

    const result = retarget(current.text, current.span, draggedRange(current, cell, cells));

    if (result.text === textOf(draft.value)) {
      return;
    }

    lastPick = { text: result.text, start: current.span.start, end: result.end };
    session = { ...current, caret: result.end };
    editing.setDraft({ ...draft, value: result.text });
  };

  const onGripMove = (event: PointerEvent): void => {
    const { clientX: x, clientY: y } = event;

    if (session === undefined) {
      return;
    }
    dragTo(x, y);

    options.table.value?.followEdge(x, y, () => {
      dragTo(x, y);
    });
  };

  const onGripUp = (): void => {
    const caret = session?.caret;

    if (session !== undefined) {
      session = undefined;
      dragging.value = false;
      options.table.value?.stopEdge();
    }

    if (caret === undefined) {
      return;
    }

    void placeCaretIn(options.root.value, options.nameField.value, caret);
  };

  const shiftPick = (shift: TextShift, text: string): void => {
    if (lastPick?.text !== text) {
      return;
    }

    lastPick = {
      text: shift.text,
      start: shiftOffset(shift, lastPick.start),
      end: shiftOffset(shift, lastPick.end),
    };
  };

  const shiftField = (shift: TextShift, text: string): void => {
    const field = caretField();

    if (field === undefined || field.value !== text) {
      return;
    }

    const selection: CaretSelection = {
      start: shiftOffset(shift, field.selectionStart ?? text.length),
      end: shiftOffset(shift, field.selectionEnd ?? text.length),
      direction: field.selectionDirection ?? undefined,
    };

    field.value = shift.text;
    field.setSelectionRange(selection.start, selection.end, selection.direction);
    void placeSelectionIn(options.root.value, options.nameField.value, shift.text, selection);
  };

  const follow = (lines: readonly LineChange[], sheet: string): void => {
    if (composing) {
      waiting = {
        lines: waiting === undefined ? lines : waiting.lines.concat(lines),
        sheet,
      };

      return;
    }

    const draft = editing.draft.value;
    const text = draftText.value;

    const shift =
      draft === undefined || !text.startsWith(FORMULA_START)
        ? undefined
        : followLines(text, lines, sheet, options.locale().formulas);

    if (draft === undefined || shift === undefined) {
      return;
    }
    if (session !== undefined) {
      onGripUp();
    }

    shiftPick(shift, text);
    shiftField(shift, text);
    editing.setDraft({ ...draft, value: shift.text });
  };

  useEventListener(options.root, 'compositionstart', () => {
    composing = true;
  });

  useEventListener(options.root, 'compositionend', () => {
    const held = waiting;

    composing = false;
    waiting = undefined;

    if (held === undefined) {
      return;
    }

    follow(held.lines, held.sheet);
  });

  return {
    segments,
    frames,
    dragging,
    picking,
    onPick,
    onKeydown,
    onGripDown,
    onGripMove,
    onGripUp,
    follow,
  };
};
