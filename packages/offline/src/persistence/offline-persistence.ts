import {
  CollabBlockKind,
  CollabRestoreKind,
  type CollabAlternative,
  type CollabBlock,
  type CollabDocument,
  type CollabPersistence,
  type CollabRestoration,
  type CollabTracking,
  type WireStep,
} from '@numior/collaboration';
import { toJSON } from '@numior/editor-core';
import { openOfflineStore, replayedDoc } from '../store/offline-store';
import { isDocument } from '../store/records';
import { GateKind, passedGate } from './gate';
import { defaultChannel, defaultLocks, ownershipOf } from './ownership';
import { createWriteQueue } from './write-queue';
import {
  OfflineCopy,
  type OfflineMeta,
  type OfflineMigration,
  type OfflinePersistenceOptions,
  type OfflinePlugins,
  type OfflineSnapshot,
  type OfflineState,
  type OfflineStep,
  type OfflineStore,
} from '../store/store.types';

interface Unwritten {
  readonly loaded: OfflineSnapshot | undefined;
  readonly steps: OfflineStep[];
  readonly alternatives: CollabAlternative[];
}

const NO_MIGRATIONS: readonly OfflineMigration[] = [];

const NO_PLUGINS: OfflinePlugins = {};

const nothing = (): Unwritten => ({ loaded: undefined, steps: [], alternatives: [] });

const refusedBefore = (refused: Unwritten, later: Unwritten): Unwritten => {
  const alternatives = [...refused.alternatives, ...later.alternatives];

  return later.loaded === undefined
    ? { loaded: refused.loaded, steps: [...refused.steps, ...later.steps], alternatives }
    : { ...later, alternatives };
};

export const offlinePersistence = (
  doc: string,
  options: OfflinePersistenceOptions,
): CollabPersistence => {
  const {
    locks = defaultLocks(),
    channel = defaultChannel(),
    onError,
    onState,
    migrations = NO_MIGRATIONS,
    ...storeOptions
  } = options;

  const currentMeta: OfflineMeta = {
    schema: { name: storeOptions.schema.name, version: storeOptions.schema.version },
    plugins: storeOptions.plugins ?? NO_PLUGINS,
  };

  let store: OfflineStore | undefined;
  let release: (() => void) | undefined;
  let opening: Promise<unknown> = Promise.resolve();
  let latest = 0;

  const told = (state: OfflineCopy): void => {
    onState?.(state);
  };

  const queue = createWriteQueue({ onError, onState: told });

  const blockedRestore = (
    state: OfflineState,
    blocks: readonly CollabBlock[],
  ): CollabRestoration => {
    const replayed = replayedDoc(storeOptions.schema, state);

    return {
      kind: CollabRestoreKind.Blocked,
      version: state.snapshot.version + state.steps.length,
      snapshot: replayed === undefined ? undefined : toJSON(replayed),
      report: { blocks, unsent: state.outbox?.steps.length ?? 0 },
    };
  };

  const restoredOf = (state: OfflineState): CollabRestoration | undefined => {
    const replayed = replayedDoc(storeOptions.schema, state);
    const version = state.snapshot.version + state.steps.length;
    const outbox = state.outbox;

    if (outbox === undefined || (outbox.steps.length === 0 && outbox.baseVersion !== version)) {
      return undefined;
    }
    if (replayed === undefined || outbox.baseVersion !== version) {
      return blockedRestore(state, [{ kind: CollabBlockKind.Damaged }]);
    }

    return {
      kind: CollabRestoreKind.Ready,
      clientId: outbox.clientId,
      version,
      snapshot: toJSON(replayed),
      pending: outbox.steps,
      alternatives: state.alternatives,
    };
  };

  const gated = async (
    opened: OfflineStore,
    state: OfflineState,
  ): Promise<CollabRestoration | undefined> => {
    const result = passedGate(state, currentMeta, migrations);

    switch (result.kind) {
      case GateKind.Blocked:
        return blockedRestore(state, result.blocks);
      case GateKind.Migrated: {
        const restored = restoredOf(result.state);

        if (restored?.kind === CollabRestoreKind.Ready) {
          await opened.replace(result.state);
        }
        return restored;
      }
      case GateKind.Open:
        return restoredOf(result.state);
    }
  };

  const open = async (): Promise<CollabRestoration | undefined> => {
    const ownership = await ownershipOf(`nui-offline:${doc}`, locks, channel);

    told(ownership.state);

    if (ownership.state !== OfflineCopy.Kept) {
      return undefined;
    }

    release = ownership.release;
    store = await openOfflineStore(doc, storeOptions);

    const state = await store.read();

    return state === undefined ? undefined : gated(store, state);
  };

  const tracked = (
    opened: OfflineStore,
    document: CollabDocument,
    clientId: string,
  ): CollabTracking => {
    latest += 1;

    const own = latest;
    let unwritten = nothing();
    let scheduled = false;

    const write = async (): Promise<void> => {
      const taken = unwritten;
      const { loaded, steps, alternatives } = taken;
      const version = document.version() ?? loaded?.version;

      scheduled = false;

      if (own !== latest || version === undefined) {
        return;
      }

      const outbox = { clientId, baseVersion: version, steps: document.pending() };

      unwritten = nothing();

      try {
        await (loaded === undefined
          ? opened.appendSteps(steps, outbox, alternatives)
          : opened.replace({ snapshot: loaded, steps, outbox, alternatives }));
      } catch (error) {
        unwritten = refusedBefore(taken, unwritten);
        throw error;
      }
    };

    const schedule = (): void => {
      if (scheduled) {
        return;
      }

      scheduled = true;
      queue.add(write);
    };

    const logged = (steps: readonly WireStep[], from: number): void => {
      steps.forEach((step, index) => {
        unwritten.steps.push({ version: from + index, step });
      });

      schedule();
    };

    return {
      changed: schedule,
      record: (alternatives) => {
        for (const entry of alternatives) {
          unwritten.alternatives.push(entry);
        }
        schedule();
      },
      forget: (alternative) => {
        unwritten = {
          ...unwritten,
          alternatives: unwritten.alternatives.filter((item) => item !== alternative),
        };

        queue.add(() => opened.removeAlternative(alternative));
      },
      document: {
        ...document,
        load: (snapshot, version) => {
          const loaded = document.load(snapshot, version);

          if (loaded && isDocument(snapshot)) {
            unwritten = { ...unwritten, loaded: { version, document: snapshot }, steps: [] };
            schedule();
          }
          return loaded;
        },
        receive: (batch) => {
          const received = document.receive(batch);

          if (received) {
            logged(batch.steps, batch.version);
          }
          return received;
        },
        confirm: (count, version) => {
          const confirmed = document.pending().slice(0, count);

          document.confirm(count, version);
          logged(confirmed, version - count);
        },
        settle: (count, steps, version) => {
          const settled = document.settle(count, steps, version);

          if (settled) {
            logged(steps, version - steps.length);
          }
          return settled;
        },
      },
    };
  };

  return {
    restore: () => {
      const restoring = open();

      opening = restoring;
      return restoring;
    },
    track: (document, clientId) =>
      store === undefined ? undefined : tracked(store, document, clientId),
    close: async () => {
      await opening;
      await queue.drained();
      store?.close();
      store = undefined;
      release?.();
      release = undefined;
    },
  };
};
