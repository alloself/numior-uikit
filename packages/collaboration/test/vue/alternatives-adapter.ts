import type { AlternativeEvent, AlternativesAdapter, CollabAlternative } from '../../src';
import { alternativeId } from '../../src/history/alternatives';

export interface FakeAlternativesAdapter extends AlternativesAdapter {
  readonly stored: () => readonly string[];
  readonly added: () => readonly (readonly string[])[];
  readonly emit: (event: AlternativeEvent) => void;
  readonly save: (alternative: CollabAlternative) => void;
  readonly refuse: (...refused: readonly (keyof AlternativesAdapter)[]) => void;
  readonly hold: () => () => void;
  readonly listeners: () => number;
}

export const lostValue = (overrides: Partial<CollabAlternative> = {}): CollabAlternative => {
  const lost = {
    version: 3,
    nodeId: 'title',
    attr: 'level',
    value: 3,
    clientId: 'boris',
    author: { id: 'boris', name: 'Boris' },
    createdAt: '2026-11-09T10:00:00.000Z',
    ...overrides,
  };

  return { ...lost, id: alternativeId(lost) };
};

export const fakeAlternativesAdapter = (
  seed: readonly CollabAlternative[] = [],
): FakeAlternativesAdapter => {
  const stored = new Map(seed.map((alternative) => [alternative.id, alternative]));
  const listeners = new Set<(event: AlternativeEvent) => void>();
  const added: (readonly string[])[] = [];
  const removed = new Set<string>();
  let refusals: ReadonlySet<keyof AlternativesAdapter> = new Set();
  let held = Promise.resolve();

  const answered = async <T>(action: keyof AlternativesAdapter, answer: () => T): Promise<T> => {
    await held;

    if (refusals.has(action)) {
      throw new Error('refused');
    }
    return answer();
  };

  const emit = (event: AlternativeEvent): void => {
    listeners.forEach((listener) => {
      listener(event);
    });
  };

  return {
    stored: () => [...stored.keys()],
    added: () => added,
    emit,
    save: (alternative) => {
      stored.set(alternative.id, alternative);
    },
    refuse: (...refused) => {
      refusals = new Set(refused);
    },
    hold: () => {
      let release: (() => void) | undefined;

      held = new Promise<void>((resolve) => {
        release = resolve;
      });

      return () => {
        release?.();
      };
    },
    listeners: () => listeners.size,
    list: () => {
      const listed = [...stored.values()];

      return answered('list', () => listed);
    },
    add: (_doc, alternatives) => {
      added.push(alternatives.map((alternative) => alternative.id));

      return answered('add', () => {
        for (const alternative of alternatives) {
          if (removed.has(alternative.id) || stored.has(alternative.id)) {
            continue;
          }

          stored.set(alternative.id, alternative);
        }
      });
    },
    remove: (_doc, id) =>
      answered('remove', () => {
        removed.add(id);
        stored.delete(id);
      }),
    subscribe: (_doc, listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
};
