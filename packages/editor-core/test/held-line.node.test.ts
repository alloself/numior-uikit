import * as fc from 'fast-check';
import { describe, expect, it } from 'vite-plus/test';
import {
  composedText,
  currentOffset,
  followLine,
  holdLine,
  shownOffset,
  whileCaretStood,
  type HeldLine,
} from '../src/view/held-line';

interface Stand {
  readonly text: string;
  readonly caret?: number;
}

interface Splice {
  readonly at: number;
  readonly count: number;
  readonly put: string;
}

const splice = (text: string, { at, count, put }: Splice): string => {
  const from = at % (text.length + 1);

  return `${text.slice(0, from)}${put}${text.slice(from + count)}`;
};

const CARET = /\|/u;

const standOf = (marked: string): Stand => {
  const caret = marked.search(CARET);

  return caret < 0 ? { text: marked } : { text: marked.replace(CARET, ''), caret };
};

const held = (base: string, ...texts: readonly string[]): HeldLine => {
  const start = standOf(base);

  return texts.reduce(
    (line, marked) => {
      const { text, caret } = standOf(marked);

      return followLine(line, text, caret);
    },
    holdLine(start.text, start.caret),
  );
};

const finished = (line: HeldLine, shown: string): string =>
  composedText(line, shown).edits.reduce(
    (text, { from, to, text: put }) => `${text.slice(0, from)}${put}${text.slice(to)}`,
    line.text,
  );

const lettersOf = (text: string, wanted: RegExp): string => text.replaceAll(wanted, '');

const spliceOf = (...letters: readonly string[]): fc.Arbitrary<Splice> =>
  fc.record({
    at: fc.nat({ max: 40 }),
    count: fc.nat({ max: 4 }),
    put: fc.string({ unit: fc.constantFrom(...letters), maxLength: 4 }),
  });

describe('a line held while a word is composed in it', () => {
  it('puts the composed word where it stood after others changed the letters around it', () => {
    const line = held('one two', 'one', 'zero one');

    expect(finished(line, 'one twoにほ')).toBe('zero oneにほ');
  });

  it('keeps what someone else wrote inside the word that is composed again', () => {
    const line = held('a word here', 'a woXYrd here');

    expect(finished(line, 'a WORLD here')).toBe('a WORLDXY here');
  });

  it('writes the composed word next to the one someone else put in the place of the old word', () => {
    const line = held('a word here', 'a here', 'a thing here');

    expect(finished(line, 'a слово here')).toBe('a словоthing here');
  });

  it('has nothing to write when the composition was cancelled', () => {
    const line = held('one', 'one two');

    expect(composedText(line, 'one', 1)).toEqual({ edits: [], caret: undefined });
  });

  it('translates offsets between the text on the screen and the text of the document', () => {
    const line = held('abcd', 'XXabcd', 'XXad');

    expect([0, 1, 4].map((offset) => currentOffset(line, offset))).toEqual([0, 3, 4]);
    expect([0, 2, 3, 4].map((offset) => shownOffset(line, offset))).toEqual([0, 0, 1, 4]);
  });

  it('keeps the word at the caret when others change the line on both sides at once', () => {
    const line = held('one two| three', 'One two| three!');

    expect(finished(line, 'one twoй three')).toBe('One twoй three!');
  });

  it('writes at the caret when the word could as well stand a letter further', () => {
    const line = held('a|n', 'a|Xn');

    expect(finished(line, 'ann')).toBe('anXn');
  });

  it('takes away the letter before the caret when its neighbour is the same', () => {
    const line = held('an|n', 'an|Xn');

    expect(finished(line, 'an')).toBe('aXn');
  });

  it('answers where the caret of the finished word stands', () => {
    const line = held('one two| three', 'One two| three!');

    const caretOf = (shown: string, seen: number): number | undefined =>
      composedText(line, shown, seen).caret;

    expect(caretOf('one twoй three', 8)).toBe(8);
    expect(caretOf('one twoй three', 2)).toBe(2);
    expect(caretOf('one twoй three', 14)).toBe(14);
  });

  it('goes back to the last text the caret stood in', () => {
    const line = held('ab|', 'Xab|', 'X');

    expect(whileCaretStood(line)).toMatchObject({ text: 'Xab', caret: 3 });
    expect(finished(followLine(whileCaretStood(line), 'zab', 3), 'abй')).toBe('zabй');
  });

  it('never loses a letter of the other person or of the composed word', () => {
    fc.assert(
      fc.property(
        fc.string({ unit: fc.constantFrom('a', 'b', 'c'), maxLength: 12 }),
        spliceOf('Ж', 'Щ'),
        fc.array(spliceOf('X', 'Y', 'Z'), { maxLength: 6 }),
        (base, own, changes) => {
          const line = changes.reduce(
            (followed, change) => followLine(followed, splice(followed.text, change)),
            holdLine(base),
          );

          const theirs = line.text;
          const result = finished(line, splice(base, own));

          expect(lettersOf(result, /[^XYZ]/gu)).toBe(lettersOf(theirs, /[^XYZ]/gu));
          expect(result).toContain(own.put);
        },
      ),
    );
  });
});
