import {
  blockSpotOf,
  createIdSource,
  definePlugin,
  fromJSON,
  StepKind,
  toJSON,
  type Doc,
  type DocJSON,
  type EditorState,
  type IdSource,
  type Plugin,
  type Transaction,
} from '@numior/editor-core';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { createCollabClient } from '../client/client';
import {
  CollabBlockKind,
  CollabFailure,
  CollabRestoreKind,
  CollabStatusKind,
  type CollabAlternative,
  type CollabClient,
  type CollabFailureView,
  type CollabReport,
  type CollabStatus,
  type CollabTracking,
} from '../client/client.types';
import { collab, collabProgress } from '../editor/collab';
import type { UnconfirmedStep } from '../editor/collab.types';
import { editorCollabDocument } from '../editor/editor-document';
import {
  presenceChanged,
  presenceOf,
  remotePeers,
  remotePresence,
  setRemotePresence,
} from '../editor/presence';
import type { EditorPresence, RemotePeer } from '../editor/presence.types';
import { restoredDocument } from '../editor/restored';
import { isFieldFilled } from '../filled-field';
import type { CollabAlternatives, CollabEditor, UseCollabEditorOptions } from './collab.types';
import { sharedAlternatives } from './shared-alternatives';

const NO_PEERS: readonly RemotePeer[] = [];

const NO_PLUGINS: readonly Plugin[] = [];

const newClientId = (): string => Math.random().toString(36).slice(2, 10);

const isConfirmed = (state: EditorState | undefined): boolean =>
  state !== undefined && collabProgress(state)?.pending === 0;

const isOutdated = (status: CollabStatus): boolean =>
  status.kind === CollabStatusKind.Failed && status.reason === CollabFailure.Outdated;

const samePlace = (state: EditorState, before: EditorState): boolean =>
  state.doc === before.doc &&
  state.selection === before.selection &&
  blockSpotOf(state) === blockSpotOf(before);

export const useCollabEditor = (options: UseCollabEditorOptions): CollabEditor => {
  const { doc, user, schema, transport, editor, persistence, history } = options;
  const sessionId = newClientId();
  const sessionIds = createIdSource(`${sessionId}-`);
  const ready = ref(false);
  const document = shallowRef<DocJSON>();
  const plugins = shallowRef<readonly Plugin[]>(NO_PLUGINS);
  const ids = shallowRef<IdSource>();
  const peers = shallowRef<readonly RemotePeer[]>(NO_PEERS);
  const status = shallowRef<CollabStatus>({ kind: CollabStatusKind.Connecting });
  const readOnly = ref(false);
  const report = shallowRef<CollabReport>();
  const failure = shallowRef<CollabFailureView>();

  let clientId = sessionId;
  let client: CollabClient | undefined;
  let tracking: CollabTracking | undefined;
  let latest: EditorState | undefined;
  let present: ReadonlyMap<string, unknown> = new Map();
  let sentPresence: EditorPresence | undefined;
  let awaitingEditor = false;
  let rejoining = false;
  let stopped = false;

  const shared = sharedAlternatives({
    doc,
    adapter: history?.alternatives,
    settled: () => isConfirmed(latest),
    forget: (alternative) => {
      tracking?.forget(alternative);
    },
  });

  const dispatch = (tr: Transaction): void => {
    editor()?.run((_state, apply) => {
      apply?.(tr);
      return true;
    });
  };

  const offerPresence = (state: EditorState): void => {
    const next = presenceOf(state, user);

    if (sentPresence !== undefined && !presenceChanged(sentPresence, next, state)) {
      return;
    }

    sentPresence = next;
    client?.setPresence(next);
  };

  const bridge = definePlugin({
    name: 'collabBridge',
    props: {
      stateChanged: (state, before) => {
        if (rejoining) {
          return;
        }

        latest = state;
        peers.value = remotePeers(state);

        if (isConfirmed(state) && !isConfirmed(before)) {
          shared.offer();
        }
        if (state.doc !== before.doc) {
          client?.sync();
          tracking?.changed();
        }
        if (samePlace(state, before)) {
          return;
        }

        offerPresence(state);
      },
    },
  });

  const show = (loaded: Doc, version: number, unconfirmed?: readonly UnconfirmedStep[]): void => {
    ids.value = sessionIds;
    plugins.value = [collab({ version, unconfirmed }), remotePresence(), bridge];
    document.value = toJSON(loaded);
    ready.value = true;
  };

  const open = (loaded: Doc, version: number): void => {
    rejoining = false;
    readOnly.value = report.value !== undefined;
    show(loaded, version);
  };

  const replace = async (loaded: Doc, version: number): Promise<void> => {
    ready.value = false;

    await nextTick();

    if (stopped) {
      return;
    }

    open(loaded, version);
  };

  const load = (loaded: Doc, version: number): void => {
    if (rejoining) {
      void replace(loaded, version);
    } else {
      open(loaded, version);
    }
  };

  const connect = (): void => {
    const inner = editorCollabDocument({
      schema,
      getState: () => latest,
      dispatch,
      load,
      authorOf: (id) => peers.value.find((peer) => peer.clientId === id)?.user,
      onAlternatives: (found) => {
        tracking?.record(found);
        shared.keep(found);
      },
    });

    tracking = persistence?.track(inner, clientId);

    const held = tracking?.document ?? inner;

    client = createCollabClient({
      doc,
      clientId,
      schema: { name: schema.name, version: schema.version },
      transport,
      document: held,
      onStatus: (next) => {
        const unsent = held.pending().length;

        if (isOutdated(next) && unsent === 0 && !isFieldFilled()) {
          reopen();
          return;
        }

        status.value = next;

        if (next.kind === CollabStatusKind.Online) {
          shared.sync();
        } else {
          shared.pause();
        }
        if (next.kind !== CollabStatusKind.Failed) {
          return;
        }

        failure.value = { reason: next.reason, unsent };
        readOnly.value = true;
      },
      onPresence: (next) => {
        present = next;

        if (latest === undefined) {
          return;
        }

        dispatch(setRemotePresence(latest, next));
      },
    });
  };

  const openBlocked = async (
    blocked: CollabReport,
    snapshot: unknown,
    version: number,
  ): Promise<void> => {
    await persistence?.close();

    if (stopped) {
      return;
    }

    report.value = blocked;
    readOnly.value = true;

    const read = snapshot === undefined ? undefined : fromJSON(schema, snapshot);

    if (read?.ok === true) {
      status.value = { kind: CollabStatusKind.Offline };
      show(read.doc, version);
    } else {
      connect();
    }
  };

  const begin = async (): Promise<void> => {
    const restored = await persistence?.restore();

    if (stopped) {
      return;
    }
    if (restored === undefined) {
      connect();
      return;
    }
    if (restored.kind === CollabRestoreKind.Blocked) {
      await openBlocked(restored.report, restored.snapshot, restored.version);
      return;
    }

    const recovered = restoredDocument(schema, restored);

    if (recovered === undefined) {
      await openBlocked(
        { blocks: [{ kind: CollabBlockKind.Damaged }], unsent: restored.pending.length },
        undefined,
        restored.version,
      );

      return;
    }
    clientId = restored.clientId;
    shared.keep(restored.alternatives);
    awaitingEditor = true;
    show(recovered.doc, restored.version, recovered.unconfirmed);
  };

  const putBack = (state: EditorState, { nodeId, attr, value }: CollabAlternative): void => {
    const pos = state.doc.positionOf(nodeId);

    if (pos === undefined) {
      return;
    }

    const { tr } = state;

    if (!tr.maybeStep({ kind: StepKind.Attrs, pos, attrs: { [attr]: value } }).ok) {
      return;
    }

    dispatch(tr);
  };

  const canApply = computed(
    () => ready.value && !readOnly.value && editor()?.isEditable() === true,
  );

  const alternatives: CollabAlternatives = {
    list: shared.list,
    failed: shared.failed,
    canApply,
    apply: (alternative) => {
      if (latest === undefined || !canApply.value) {
        return;
      }

      putBack(latest, alternative);
      shared.drop(alternative);
    },
    dismiss: shared.drop,
    reveal: (alternative) => {
      editor()?.revealNode(alternative.nodeId);
    },
  };

  const reopen = (): void => {
    client?.stop();
    shared.pause();
    rejoining = ready.value;
    tracking = undefined;
    latest = undefined;
    sentPresence = undefined;
    present = new Map();
    failure.value = undefined;
    readOnly.value = true;
    status.value = { kind: CollabStatusKind.Connecting };
    connect();
  };

  const rejoin = (): void => {
    if (failure.value === undefined) {
      return;
    }

    reopen();
  };

  onMounted(() => {
    void begin();
  });

  watch(editor, (api) => {
    latest = api?.state();

    if (latest === undefined) {
      return;
    }
    if (awaitingEditor) {
      awaitingEditor = false;
      connect();
    }
    dispatch(setRemotePresence(latest, present));
    client?.refresh();
    offerPresence(latest);
  });

  onBeforeUnmount(() => {
    stopped = true;
    shared.stop();
    client?.stop();
    void persistence?.close();
  });

  return {
    ready,
    document,
    plugins,
    ids,
    peers,
    status,
    alternatives,
    readOnly,
    report,
    failure,
    rejoin,
  };
};
