# Comments

Comments hold on to a piece of text and move with it as the document changes.

<Example name="collaboration/Comments" />

Select some text and press Add comment, or open Discussions to read every thread.

## Storing comments

Comments live in your app. The editor reads and writes them through an adapter with `list`,
`create`, `reply`, `resolve` and `remove`, each of which returns a promise.

`move` saves an anchor after an edit shifted it, and `subscribe` brings in the threads that other
people change. Both are optional.

`create`, `reply` and `resolve` return the whole thread as the server saved it.

An anchor ties a thread to the text with the ids of text blocks and offsets in them. Store it as it
came: the adapter does not need to read it.

<SignatureReference :names="['CommentsAdapter', 'CommentThread']" />

## Connecting to the editor

Call `useEditorComments` with the document name, the user and the adapter. Add `comments.plugin` to
the editor plugins and `comments.action.value` to its selection actions, and the bar over the
selection gets Add comment:

```vue
<template>
  <NuiEditor
    ref="editor"
    v-model="document"
    format="json"
    label="Product description"
    :plugins="[comments.plugin]"
    :selection-actions="[comments.action.value]"
  >
    <template #overlay>
      <NuiEditorCommentPopover :comments="comments" :editor="api" />
    </template>
  </NuiEditor>
  <NuiEditorComments :comments="comments" />
</template>

<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue';
import {
  NuiEditorCommentPopover,
  NuiEditorComments,
  useEditorComments,
} from '@numior/kit/collaboration/vue';
import type { DocJSON } from '@numior/kit/editor-core';
import { NuiEditor, type NuiEditorApi } from '@numior/kit/editor';
import { shopComments } from './shop-comments';

const document = shallowRef<DocJSON>();
const editor = useTemplateRef<{ editor: NuiEditorApi }>('editor');
const api = computed(() => editor.value?.editor);

const comments = useEditorComments({
  doc: 'oslo-chair',
  user: { id: 'anna', name: 'Anna Turner' },
  adapter: shopComments,
  editor: () => api.value,
});
</script>
```

NuiEditorCommentPopover in the `overlay` slot opens the form for a new comment at the selection. A
click on marked text opens its thread. NuiEditorComments lists every thread of the document, for
example in a side panel.

With co-authors, put `comments.plugin` next to the plugins of `useCollabEditor`:
`[...plugins.value, comments.plugin]`.

<SignatureReference :names="['useEditorComments', 'UseEditorCommentsOptions', 'CollabComments']" />

## Behavior

- A thread moves with its text when anyone edits around it. When the text is deleted, the thread
  stays in the list and says that the text was removed.
- A resolved thread lets go of its text and moves to the end of the list. Reopen it, and it marks
  the text its saved anchor points to.
- Only the author of a thread can delete it.
- A read-only copy can be commented on as well: the selection actions stay in `readonly`.

## API

<ApiReference :names="['NuiEditorComments', 'NuiEditorCommentPopover']" />
