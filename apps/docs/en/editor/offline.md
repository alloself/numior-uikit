# Offline

Edits made without a connection stay in the browser and reach the server once the connection is
back.

<Example name="collaboration/Connection" />

Turn the connection off, edit the text in both panes and turn it back on.

While a client is offline, its edits wait in a queue. Once it reconnects, the client catches up
with the log, rebases the queue and sends it. Without a saved copy, the queue lives only in the
memory of the tab.

## Storing edits in the browser

Create a copy with `offlinePersistence` and pass it to `useCollabEditor` as `persistence`:

```ts
import { useCollabEditor } from '@numior/kit/collaboration/vue';
import { contentSchema } from '@numior/kit/content';
import { offlinePersistence } from '@numior/kit/offline';

const collab = useCollabEditor({
  doc: 'oslo-chair',
  user: { id: 'anna', name: 'Anna Turner' },
  schema: contentSchema,
  transport,
  editor: () => api.value,
  persistence: offlinePersistence('oslo-chair', { schema: contentSchema }),
});
```

The copy lives in IndexedDB: the document, the log of steps, the queue of unsent steps and the
overwritten values. After a reload, the editor opens the saved document at once, with the same
client id, and sends the queue when the connection is back.

The server does not keep its log forever: the ready room keeps it for 30 days. After a longer
absence the document opens read-only with the unsent edits in it, so they can be copied.

The log is compacted into the document after 500 steps. A write the browser refuses is tried again
after 1, 2 and 4 seconds and so on, up to 30. Meanwhile the edits stay in the memory of the tab.

Open again after a failure drops the saved queue as well.

When the user signs out, delete the copy with `deleteOfflineDocument('oslo-chair')`. Offline copies
are for editor documents: a spreadsheet book in `useCollabWorkbook` has none.

<SignatureReference :names="['offlinePersistence', 'OfflinePersistenceOptions', 'OfflineStoreOptions']" />

## One tab writes

Only one tab keeps the copy of a document. Other tabs with the same document work as plain clients
and save nothing.

`onState` reports what happens to the copy, and your app decides how to show it:

```ts
import { ref } from 'vue';
import { OfflineCopy, offlinePersistence } from '@numior/kit/offline';

const copy = ref<OfflineCopy>();

const persistence = offlinePersistence('oslo-chair', {
  schema: contentSchema,
  onState: (state) => {
    copy.value = state;
  },
});
```

| State         | Meaning                                                                       |
| ------------- | ----------------------------------------------------------------------------- |
| `kept`        | This tab keeps the copy                                                       |
| `failing`     | The browser refuses to write, and the edits are only in the memory of the tab |
| `elsewhere`   | Another tab keeps the copy, and this one works without it                     |
| `unavailable` | The browser has neither Web Locks nor `BroadcastChannel`, so nothing is saved |

## New schema version

A copy saved by an older version of your app may not fit the new schema. Describe the change in
`migrations`, and the copy is converted on the device before the client connects:

```ts
const persistence = offlinePersistence('oslo-chair', {
  schema: contentSchema,
  migrations: [{ subject: 'schema', from: 4, to: 5, document: upgradeDocument, step: upgradeStep }],
});
```

The copy remembers the versions of the schema and of the plugins in `plugins` it was saved with.
`subject` is `schema` for the document schema, or the name of a plugin listed in `plugins`.

`document` converts the saved document, and `step` converts each saved step or returns `undefined`
when it cannot.

When no migration fits, the document opens read-only, and `report` of `useCollabEditor` says why.
Show it with NuiCollabReport. The queue stays on the device and does not reach the server.

```vue
<NuiCollabReport v-if="report !== undefined" :report="report" />
```

## API

<ApiReference name="NuiCollabReport" />
