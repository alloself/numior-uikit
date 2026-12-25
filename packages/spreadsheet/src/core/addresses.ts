export interface AddressChange {
  readonly sheet?: string | undefined;
  readonly lines?: boolean | undefined;
  readonly whole?: boolean | undefined;
}

export interface AddressJournal {
  readonly moved: boolean;
  readonly replaced: boolean;
  movedOn(sheet: string): boolean;
  linesMovedOn(sheet: string): boolean;
  note(change: AddressChange): void;
  around<T extends Outcome>(step: object, run: () => T): T;
}

type Outcome = { readonly ok: true; readonly inverse: object } | { readonly ok: false };

interface Span {
  readonly from: number;
  readonly last: AddressChange | undefined;
}

export const createAddressJournal = (): AddressJournal => {
  const changes: AddressChange[] = [];
  const spans = new WeakMap<object, Span>();

  const replaced = (): boolean => changes.some((change) => change.whole === true);

  return {
    get moved() {
      return changes.length > 0;
    },
    get replaced() {
      return replaced();
    },
    movedOn: (sheet) => replaced() || changes.some((change) => change.sheet === sheet),
    linesMovedOn: (sheet) =>
      replaced() || changes.some((change) => change.lines === true && change.sheet === sheet),
    note: (change) => {
      changes.push(change);
    },
    around: (step, run) => {
      const from = changes.length;
      const span = spans.get(step);
      const takesBack = span !== undefined && span.last === changes.at(-1);
      const outcome = run();

      if (!outcome.ok) {
        changes.length = Math.min(changes.length, from);
        return outcome;
      }
      if (takesBack) {
        changes.length = span.from;
      } else if (changes.length > from) {
        spans.set(outcome.inverse, { from, last: changes.at(-1) });
      }

      return outcome;
    },
  };
};
