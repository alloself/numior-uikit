import { createDoc, createState, fromJSON, toJSON, type EditorState } from '@numior/editor-core';
import { fixtureSchema, generateDoc } from '@numior/editor-core/fixtures';
import type { NuiEditorApi } from '@numior/editor-vue';
import { flushPromises, mount } from '@vue/test-utils';
import { nextTick, shallowRef } from 'vue';
import type {
  ClientMessage,
  CollabAlternative,
  CollabPersistence,
  CollabRestoration,
  CollabTransport,
  HistoryAdapter,
  TransportListener,
} from '../../src';
import { ServerErrorCode, ServerMessageKind } from '../../src';
import type { CollabEditor } from '../../src/vue/collab.types';
import PersistenceHost from './PersistenceHost.vue';

interface PersistenceDriver {
  readonly sent: () => readonly ClientMessage[];
  readonly opened: () => number;
  readonly closed: () => number;
  readonly collab: () => CollabEditor;
  readonly mountEditor: (isEditable?: boolean) => Promise<void>;
  readonly loaded: () => Promise<void>;
  readonly welcome: () => Promise<void>;
  readonly outlive: () => Promise<void>;
  readonly unmount: () => void;
  readonly putBack: (alternative: CollabAlternative) => void;
  readonly headingLevel: () => unknown;
  readonly forgotten: () => readonly CollabAlternative[];
}

export const snapshotOfFixture = (): unknown =>
  toJSON(generateDoc(fixtureSchema, { blocks: 1, seed: 1 }));

export const headingSnapshot = (): unknown =>
  toJSON(
    createDoc(
      fixtureSchema,
      fixtureSchema.element(fixtureSchema.top.name, {
        id: 'root',
        content: [fixtureSchema.element('heading', { id: 'title', attrs: { level: 1 } })],
      }),
    ),
  );

const apiFor = (
  collab: CollabEditor,
  isEditable: boolean,
  onChange: (state: EditorState) => void,
): NuiEditorApi => {
  const read = fromJSON(fixtureSchema, collab.document.value);

  if (!read.ok) {
    throw new Error('The restored document did not parse');
  }

  let state = createState({ doc: read.doc, plugins: [...collab.plugins.value] });

  return {
    state: () => state,
    isEditable: () => isEditable,
    run: (command) =>
      command(state, (tr) => {
        state = state.apply(tr);
        onChange(state);
      }),
    focus: () => undefined,
    flush: () => undefined,
    coordsAt: () => undefined,
    posAt: () => undefined,
    contentBox: () => undefined,
    revealNode: () => undefined,
    watchLayout: () => () => undefined,
  };
};

export const createPersistenceDriver = (
  restored: CollabRestoration | undefined,
  history?: HistoryAdapter,
): PersistenceDriver => {
  const sent: ClientMessage[] = [];
  const editor = shallowRef<NuiEditorApi>();
  let opened = 0;
  let closed = 0;
  let collab: CollabEditor | undefined;
  let edited: EditorState | undefined;
  let server: TransportListener | undefined;
  const forgotten: CollabAlternative[] = [];

  const transport: CollabTransport = {
    open: (listener) => {
      opened += 1;
      server = listener;
      queueMicrotask(listener.opened);

      return {
        send: (message) => {
          sent.push(message);
        },
        close: listener.closed,
      };
    },
  };

  const persistence: CollabPersistence = {
    restore: () => Promise.resolve(restored),
    track: (document) => ({
      document,
      changed: () => undefined,
      record: () => undefined,
      forget: (alternative) => {
        forgotten.push(alternative);
      },
    }),
    close: () => {
      closed += 1;
      return Promise.resolve();
    },
  };

  const wrapper = mount(PersistenceHost, {
    props: {
      options: {
        doc: 'doc',
        user: { id: 'anna', name: 'Анна' },
        schema: fixtureSchema,
        transport,
        editor: () => editor.value,
        persistence,
        history,
      },
      capture: (value: CollabEditor) => {
        collab = value;
      },
    },
  });

  const current = (): CollabEditor => {
    if (collab === undefined) {
      throw new Error('The host did not capture the composable');
    }
    return collab;
  };

  return {
    sent: () => sent,
    opened: () => opened,
    closed: () => closed,
    collab: current,
    loaded: async () => {
      await flushPromises();
    },
    welcome: async () => {
      server?.message({
        kind: ServerMessageKind.Welcome,
        version: 5,
        presence: [],
      });

      await flushPromises();
    },
    outlive: async () => {
      server?.message({ kind: ServerMessageKind.Error, code: ServerErrorCode.Outdated });
      await flushPromises();
    },
    mountEditor: async (isEditable = true) => {
      editor.value = apiFor(current(), isEditable, (state) => {
        edited = state;
      });

      await nextTick();
      await flushPromises();
    },
    unmount: () => {
      wrapper.unmount();
    },
    putBack: (alternative) => {
      current().alternatives.apply(alternative);
    },
    headingLevel: () => edited?.doc.byId('title')?.attrs['level'],
    forgotten: () => forgotten,
  };
};
