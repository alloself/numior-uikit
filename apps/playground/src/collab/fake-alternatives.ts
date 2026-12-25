import {
  AlternativeEventKind,
  type AlternativesAdapter,
  type CollabAlternative,
} from '@numior/collaboration';
import { RecordEventKind, sharedRecords } from './shared-records';

export const fakeAlternatives = (): AlternativesAdapter => {
  const stored = sharedRecords<CollabAlternative>('nui-collab-alternatives');

  return {
    list: stored.list,
    add: (doc, alternatives) => {
      for (const alternative of alternatives) {
        const { id } = alternative;

        if (stored.isRemoved(id) || stored.find(doc, id) !== undefined) {
          continue;
        }

        stored.put(doc, alternative);
      }

      return Promise.resolve();
    },
    remove: (doc, id) => {
      stored.remove(doc, id);
      return Promise.resolve();
    },
    subscribe: (doc, listener) =>
      stored.subscribe(doc, (event) => {
        listener(
          event.kind === RecordEventKind.Changed
            ? { kind: AlternativeEventKind.Changed, alternative: event.record }
            : { kind: AlternativeEventKind.Removed, id: event.id },
        );
      }),
  };
};
