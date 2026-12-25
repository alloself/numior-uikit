import { useTimeoutFn } from '@vueuse/core';
import { computed, readonly, ref, shallowRef, type ComputedRef, type Ref } from 'vue';
import type { CollabAlternative } from '../client/client.types';
import { isCollabAlternative, knownAlternatives } from '../history/alternatives';
import {
  AlternativeEventKind,
  type AlternativeEvent,
  type AlternativesAdapter,
} from '../history/history.types';

type AlternativeMap = ReadonlyMap<string, CollabAlternative>;

interface SharedAlternativesOptions {
  readonly doc: string;
  readonly adapter: AlternativesAdapter | undefined;
  readonly settled: () => boolean;
  readonly forget: (alternative: CollabAlternative) => void;
}

interface SharedAlternatives {
  readonly list: ComputedRef<readonly CollabAlternative[]>;
  readonly failed: Readonly<Ref<boolean>>;
  readonly keep: (alternatives: readonly CollabAlternative[]) => void;
  readonly offer: () => void;
  readonly drop: (alternative: CollabAlternative) => void;
  readonly sync: () => void;
  readonly pause: () => void;
  readonly stop: () => void;
}

const NOTHING: AlternativeMap = new Map();

const ANSWER_LIMIT = 30_000;

const FIRST_PAUSE = 1000;

const LONGEST_PAUSE = 30_000;

const byId = (alternatives: Iterable<CollabAlternative>): AlternativeMap =>
  new Map(Array.from(alternatives, (alternative) => [alternative.id, alternative]));

const latestFirst = (left: CollabAlternative, right: CollabAlternative): number =>
  right.createdAt.localeCompare(left.createdAt) || right.version - left.version;

const without = (alternatives: AlternativeMap, id: string): AlternativeMap => {
  const left = new Map(alternatives);

  left.delete(id);
  return left;
};

const isDone = async (action: () => Promise<void> | void): Promise<boolean> => {
  try {
    await action();
    return true;
  } catch {
    return false;
  }
};

export const sharedAlternatives = ({
  doc,
  adapter,
  settled,
  forget,
}: SharedAlternativesOptions): SharedAlternatives => {
  const own = shallowRef(NOTHING);
  const shared = shallowRef(NOTHING);
  const failed = ref(false);

  const removed = new Set<string>();
  const leaving = new Set<string>();

  let fresh = new Map<string, CollabAlternative>();
  let request: AbortController | undefined;
  let unsubscribe: (() => void) | undefined;
  let isOnline = false;
  let failures = 0;
  let wait = 0;

  const again = useTimeoutFn(
    () => {
      failed.value ||= request !== undefined;
      void exchange();
    },
    () => wait,
    { immediate: false },
  );

  const list = computed(() =>
    [...new Map([...own.value, ...shared.value]).values()].toSorted(latestFirst),
  );

  const release = (id: string): void => {
    const alternative = own.value.get(id);

    if (alternative === undefined) {
      return;
    }

    own.value = without(own.value, id);
    forget(alternative);
  };

  const takeOut = (id: string): void => {
    removed.add(id);
    shared.value = without(shared.value, id);
    release(id);
  };

  const learned = (event: AlternativeEvent): void => {
    switch (event.kind) {
      case AlternativeEventKind.Changed: {
        const { alternative } = event;

        if (!isCollabAlternative(alternative) || removed.has(alternative.id)) {
          return;
        }

        fresh.set(alternative.id, alternative);
        shared.value = new Map(shared.value).set(alternative.id, alternative);
        break;
      }
      case AlternativeEventKind.Removed:
        takeOut(event.id);
        break;
    }
  };

  const withdrawn = async (service: AlternativesAdapter, signal: AbortSignal): Promise<boolean> => {
    const answers = await Promise.all(
      Array.from(leaving, async (id) => {
        const isGone = await isDone(() => service.remove(doc, id, signal));

        if (isGone) {
          leaving.delete(id);
        }
        return isGone;
      }),
    );

    return answers.every(Boolean);
  };

  const read = async (
    service: AlternativesAdapter,
    signal: AbortSignal,
    sent: readonly CollabAlternative[],
  ): Promise<void> => {
    const listed = knownAlternatives(await service.list(doc, signal));

    if (signal.aborted) {
      return;
    }

    shared.value = byId([...listed, ...fresh.values()].filter(({ id }) => !removed.has(id)));

    sent.forEach(({ id }) => {
      release(id);
    });
  };

  const exchanged = async (service: AlternativesAdapter, signal: AbortSignal): Promise<boolean> => {
    const sent = settled() ? [...own.value.values()] : [];

    const isHeard = await isDone(() => {
      unsubscribe ??= service.subscribe?.(doc, learned);
    });

    const isWithdrawn = await withdrawn(service, signal);
    const isAdded = sent.length === 0 || (await isDone(() => service.add(doc, sent, signal)));
    const isRead = await isDone(() => read(service, signal, isAdded ? sent : []));

    return isHeard && isWithdrawn && isAdded && isRead;
  };

  const waits = (): boolean => leaving.size > 0 || (settled() && own.value.size > 0);

  const startTimer = (pause: number): void => {
    wait = pause;
    again.start();
  };

  const exchange = async (): Promise<void> => {
    if (adapter === undefined || !isOnline) {
      return;
    }

    request?.abort();

    const current = new AbortController();

    request = current;
    fresh = new Map();
    startTimer(ANSWER_LIMIT);

    const isComplete = await exchanged(adapter, current.signal);

    if (current.signal.aborted) {
      return;
    }

    request = undefined;
    again.stop();
    failed.value = !isComplete;

    if (!isComplete) {
      startTimer(Math.min(LONGEST_PAUSE, FIRST_PAUSE * 2 ** failures));
      failures += 1;
      return;
    }

    failures = 0;

    if (!waits()) {
      return;
    }

    await exchange();
  };

  const pause = (): void => {
    isOnline = false;
    request?.abort();
    request = undefined;
    again.stop();
  };

  return {
    list,
    failed: readonly(failed),
    keep: (alternatives) => {
      const found = new Map(own.value);

      for (const alternative of alternatives) {
        if (removed.has(alternative.id)) {
          forget(alternative);
          continue;
        }

        found.set(alternative.id, alternative);
      }

      own.value = found;
    },
    offer: () => {
      if (request !== undefined || failures > 0 || own.value.size === 0) {
        return;
      }

      void exchange();
    },
    drop: ({ id }) => {
      takeOut(id);

      if (adapter === undefined) {
        return;
      }

      leaving.add(id);

      if (request !== undefined) {
        return;
      }

      void exchange();
    },
    sync: () => {
      isOnline = true;
      failures = 0;
      void exchange();
    },
    pause,
    stop: () => {
      pause();
      unsubscribe?.();
    },
  };
};
