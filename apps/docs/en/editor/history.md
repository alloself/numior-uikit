# Versions

Save versions of a document and go back to any of them.

<Example name="collaboration/History" />

Pick a version in the list to open it, or press Save version to keep the current text.

## Storing versions

Versions live in your app. The editor reads them through an adapter with `versions` and `load`,
and `save` adds a new one.

Without `save`, the panel has no Save version button, and the list shows only the versions your app
saved itself, for example once an hour.

The `label` of a version shows on the first line, and the date next to the name of the author.

<SignatureReference :names="['HistoryAdapter', 'DocumentVersion']" />

## Connecting the panel

Call `useEditorHistory` with the document name, the user and the adapter, and pass the result to
the panel:

```vue
<template>
  <NuiEditor ref="editor" v-model="document" format="json" label="Product description" />
  <NuiEditorHistory :history="history" />
</template>

<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue';
import { NuiEditorHistory, useEditorHistory } from '@numior/kit/collaboration/vue';
import type { DocJSON } from '@numior/kit/editor-core';
import { NuiEditor, type NuiEditorApi } from '@numior/kit/editor';
import { shopHistory } from './shop-history';

const document = shallowRef<DocJSON>();
const editor = useTemplateRef<{ editor: NuiEditorApi }>('editor');
const api = computed(() => editor.value?.editor);

const history = useEditorHistory({
  doc: 'oslo-chair',
  user: { id: 'anna', name: 'Anna Turner' },
  adapter: shopHistory,
  editor: () => api.value,
});
</script>
```

The panel lists versions from new to old. An open version shows as a read-only document and marks
what changed since the previous one. Show changes turns the marks off.

Restore this version puts it into the editor as one edit: Undo brings the text back, and co-authors
get it like any other edit.

<SignatureReference :names="['useEditorHistory', 'UseEditorHistoryOptions', 'CollabHistory']" />

## Overwritten values

When two authors change the same value at once, such as a cell of a document table, the edit
that reaches the server last wins. Pass `alternatives` from `useCollabEditor` to the panel to list
the other values under the versions:

```vue
<NuiEditorHistory :history="history" :alternatives="alternatives" />
```

Each value can be put back, shown in the document or hidden. Typing leaves no such values: text
edits made at once are merged, and both stay.

Without a store, only the author whose edit won sees the overwritten value. To show it to everyone,
add `alternatives` to the history adapter and pass this adapter to `useCollabEditor`:

```ts
const adapter: HistoryAdapter = {
  versions,
  load,
  alternatives: { list, add, remove, subscribe },
};

const { alternatives } = useCollabEditor({
  doc: 'oslo-chair',
  user,
  schema,
  transport,
  editor: () => api.value,
  history: adapter,
});
```

Put back and Hide remove the value for every participant. Until the server accepts a value, the tab
keeps it, and with [`@numior/kit/offline`](/en/editor/offline) the browser does too. A failed
request is repeated by itself.

What the server has to do:

- `add` with a known `id`, or with the `id` of a removed value, changes nothing and succeeds.
- `remove` of a value that is not there succeeds too.
- `list` after `add` returns what was added.
- Whoever reads the document may read the list, and whoever edits it may change the list.

<SignatureReference :names="['AlternativesAdapter', 'AlternativeEvent', 'CollabAlternative']" />

## API

<ApiReference name="NuiEditorHistory" />
