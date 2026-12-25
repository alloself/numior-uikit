import { range } from 'lodash-es';
import { changeBetween, type TextChange } from './text-diff';

type Letter = number | undefined;

interface Trail {
  readonly text: string;
  readonly letters: readonly Letter[];
  readonly caret: number | undefined;
}

export interface HeldLine extends Trail {
  readonly base: string;
  readonly place: number | undefined;
  readonly left: Trail | undefined;
}

export interface ComposedText {
  readonly edits: readonly TextChange[];
  readonly caret: number | undefined;
}

interface Span {
  readonly from: number;
  readonly to: number;
}

export const holdLine = (base: string, place?: number): HeldLine => ({
  base,
  place,
  text: base,
  letters: range(base.length),
  caret: place,
  left: undefined,
});

const lettersAfter = (
  letters: readonly Letter[],
  before: string,
  after: string,
): readonly Letter[] => {
  const change = changeBetween(before, after);
  const strangers = Array.from({ length: change.text.length }, (): Letter => undefined);

  return [...letters.slice(0, change.from), ...strangers, ...letters.slice(change.to)];
};

const aroundCaret = (
  held: Trail,
  known: number,
  text: string,
  caret: number,
): readonly Letter[] => [
  ...lettersAfter(held.letters.slice(0, known), held.text.slice(0, known), text.slice(0, caret)),
  ...lettersAfter(held.letters.slice(known), held.text.slice(known), text.slice(caret)),
];

const trailLeft = (held: HeldLine, caret: number | undefined): Trail | undefined => {
  if (caret !== undefined) {
    return undefined;
  }
  return held.caret === undefined
    ? held.left
    : { text: held.text, letters: held.letters, caret: held.caret };
};

export const followLine = (held: HeldLine, text: string, caret?: number): HeldLine => ({
  ...held,
  text,
  caret,
  left: trailLeft(held, caret),
  letters:
    held.caret === undefined || caret === undefined
      ? lettersAfter(held.letters, held.text, text)
      : aroundCaret(held, held.caret, text, caret),
});

export const whileCaretStood = (held: HeldLine): HeldLine => ({
  ...held,
  ...held.left,
  left: undefined,
});

export const currentOffset = ({ letters }: Trail, offset: number): number =>
  letters.findLastIndex((letter) => letter !== undefined && letter < offset) + 1;

export const shownOffset = ({ letters }: Trail, offset: number): number => {
  const before = letters.slice(0, offset).findLast((letter) => letter !== undefined);

  return before === undefined ? 0 : before + 1;
};

const replacedSpans = ({ letters }: Trail, { from, to }: TextChange): readonly Span[] =>
  letters.reduce<Span[]>((spans, letter, index) => {
    const last = spans.at(-1);

    if (letter === undefined || letter < from || letter >= to) {
      return spans;
    }
    if (last?.to === index) {
      spans.splice(-1, 1, { from: last.from, to: index + 1 });
    } else {
      spans.push({ from: index, to: index + 1 });
    }
    return spans;
  }, []);

const slidTo = (base: string, change: TextChange, place: number): TextChange => {
  const size = change.to - change.from;
  const run = change.text === '' ? base.slice(change.from, change.to) : change.text;
  let { from } = change;

  if (size > 0 && change.text !== '') {
    return change;
  }
  while (from + size > place && from > 0) {
    const steps = change.from - from;

    if (base[from - 1] !== run.at(-1 - (steps % run.length))) {
      break;
    }

    from -= 1;
  }
  if (from + size > place) {
    return change;
  }

  const turn = change.text === '' ? 0 : (change.from - from) % change.text.length;

  return {
    from,
    to: from + size,
    text: `${change.text.slice(change.text.length - turn)}${change.text.slice(0, change.text.length - turn)}`,
  };
};

const ownChange = ({ base, place }: HeldLine, shown: string): TextChange => {
  const change = changeBetween(base, shown);

  return place === undefined ? change : slidTo(base, change, place);
};

const placeOf = (held: HeldLine, own: TextChange): number => {
  const { place, caret } = held;
  const atCaret = place !== undefined && own.from <= place && place <= own.to;

  return atCaret && caret !== undefined ? caret : currentOffset(held, own.from);
};

const caretAfter = (
  held: HeldLine,
  own: TextChange,
  spans: readonly Span[],
  from: number,
  seen: number,
): number => {
  const end = own.from + own.text.length;

  if (seen < own.from) {
    return currentOffset(held, seen);
  }
  if (seen <= end) {
    return from + seen - own.from;
  }

  const removed = spans.reduce((sum, span) => sum + span.to - span.from, 0);

  return currentOffset(held, seen - end + own.to) - removed + own.text.length;
};

export const composedText = (held: HeldLine, shown: string, seen?: number): ComposedText => {
  const own = ownChange(held, shown);

  if (own.from === own.to && own.text === '') {
    return { edits: [], caret: undefined };
  }

  const place = placeOf(held, own);
  const spans = replacedSpans(held, own);
  const [first = { from: place, to: place }, ...others] = spans;

  return {
    edits: [
      ...others.toReversed().map((span): TextChange => ({ ...span, text: '' })),
      { ...first, text: own.text },
    ],
    caret: seen === undefined ? undefined : caretAfter(held, own, spans, first.from, seen),
  };
};
