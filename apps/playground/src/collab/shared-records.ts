import { promiseTimeout, useBroadcastChannel } from '@vueuse/core';
import { watch } from 'vue';

interface Identified {
  readonly id: string;
}

type RecordEvent<T extends Identified> =
  | { readonly kind: typeof RecordEventKind.Changed; readonly record: T }
  | { readonly kind: typeof RecordEventKind.Removed; readonly id: string };

type Listener<T extends Identified> = (event: RecordEvent<T>) => void;

type Notice<T extends Identified> =
  | { readonly kind: typeof NoticeKind.Ask; readonly doc: string }
  | { readonly kind: typeof NoticeKind.All; readonly doc: string; readonly records: readonly T[] }
  | {
      readonly kind: typeof NoticeKind.Event;
      readonly doc: string;
      readonly event: RecordEvent<T>;
    };

export interface SharedRecords<T extends Identified> {
  readonly list: (doc: string) => Promise<readonly T[]>;
  readonly find: (doc: string, id: string) => T | undefined;
  readonly isRemoved: (id: string) => boolean;
  readonly put: (doc: string, record: T) => void;
  readonly remove: (doc: string, id: string) => void;
  readonly subscribe: (doc: string, listener: Listener<T>) => () => void;
}

export const RecordEventKind = { Changed: 'changed', Removed: 'removed' } as const;

const NoticeKind = { Ask: 'ask', All: 'all', Event: 'event' } as const;

const ANSWER_WAIT = 150;

export const sharedRecords = <T extends Identified>(channel: string): SharedRecords<T> => {
  const { data, post } = useBroadcastChannel<Notice<T>, Notice<T>>({ name: channel });
  const rooms = new Map<string, ReadonlyMap<string, T>>();
  const listeners = new Map<string, Set<Listener<T>>>();
  const removed = new Set<string>();

  const recordsOf = (doc: string): ReadonlyMap<string, T> => rooms.get(doc) ?? new Map<string, T>();

  const taken = (doc: string, event: RecordEvent<T>): void => {
    const records = new Map(recordsOf(doc));

    switch (event.kind) {
      case RecordEventKind.Changed:
        records.set(event.record.id, event.record);
        break;
      case RecordEventKind.Removed:
        removed.add(event.id);
        records.delete(event.id);
        break;
    }

    rooms.set(doc, records);
  };

  const told = (doc: string, event: RecordEvent<T>): void => {
    taken(doc, event);
    post({ kind: NoticeKind.Event, doc, event });
  };

  const announced = (doc: string, event: RecordEvent<T>): void => {
    taken(doc, event);

    listeners.get(doc)?.forEach((listener) => {
      listener(event);
    });
  };

  const answered = (doc: string): void => {
    if (!rooms.has(doc)) {
      return;
    }

    post({ kind: NoticeKind.All, doc, records: [...recordsOf(doc).values()] });
  };

  const merged = (doc: string, records: readonly T[]): void => {
    const all = new Map(recordsOf(doc));

    for (const record of records) {
      if (removed.has(record.id) || all.has(record.id)) {
        continue;
      }

      all.set(record.id, record);
    }

    rooms.set(doc, all);
  };

  const heard = (notice: Notice<T>): void => {
    switch (notice.kind) {
      case NoticeKind.Ask:
        answered(notice.doc);
        break;
      case NoticeKind.All:
        merged(notice.doc, notice.records);
        break;
      case NoticeKind.Event:
        announced(notice.doc, notice.event);
        break;
    }
  };

  watch(data, heard, { flush: 'sync' });

  return {
    list: async (doc) => {
      post({ kind: NoticeKind.Ask, doc });
      await promiseTimeout(ANSWER_WAIT);
      rooms.set(doc, recordsOf(doc));
      return [...recordsOf(doc).values()];
    },
    find: (doc, id) => recordsOf(doc).get(id),
    isRemoved: (id) => removed.has(id),
    put: (doc, record) => {
      told(doc, { kind: RecordEventKind.Changed, record });
    },
    remove: (doc, id) => {
      told(doc, { kind: RecordEventKind.Removed, id });
    },
    subscribe: (doc, listener) => {
      const group = listeners.get(doc) ?? new Set<Listener<T>>();

      listeners.set(doc, group.add(listener));

      return () => {
        group.delete(listener);
      };
    },
  };
};
