# Editor

A document editor with blocks, tables and files that saves the text as HTML or JSON.

<Example name="editor/Basic" />

Type `/` at the start of a line to turn it into another block, or press + in the top bar to insert one below.

## Installation

```ts
import { NuiEditor } from '@numior/kit/editor';
import type { DocJSON } from '@numior/kit/editor-core';
```

`@numior/kit/editor-core` holds the document model: the `DocJSON` type and functions such as `fromHTML`.
`@numior/kit/content` describes the blocks and renders a finished document, and `@numior/kit/table`
draws the tables inside it. The styles of these two modules shape the document in the editor as
well.

## Saving the document

Bind the document with `v-model`. By default the model holds an HTML string.

Set `format="json"` to keep the document as an object:

<Example name="editor/Json" />

JSON can go straight to your database and render on the site with [NuiContent](/en/editor/content),
with no HTML to parse.

An HTML model updates 300 ms after the last edit, and a JSON model after every edit. Both update
at once when the editor loses focus or its form is submitted.

The `change` event fires after every edit with the document as JSON, whatever the format of the
model.

## Choosing the toolbar

Pick a mode above the editor to compare the bars:

<Example name="editor/Toolbar" />

By default the editor shows both bars: formatting on top and a bar over the selected text. The
block type, such as a heading or a code block, is picked in the bar over the selection.

Touch screens have no bar over the selection, so there the block type moves to the top bar. It
sits there with `toolbar="fixed"` as well.

On a phone, the top bar docks above the on-screen keyboard while you type and gets buttons to indent
and outdent list items.

With `none`, there are no bars: text is styled with shortcuts, Markdown and the slash menu.

## Mentions

Pass a search function to `mentions`:

<Example name="editor/Mentions" />

Typing @ opens the list at the caret. The editor waits for a short pause before it calls the
function and aborts a stale call through `signal`. A mention keeps the person's id and name in
the document.

<SignatureReference :names="['NuiEditorMentions', 'NuiEditorMention']" />

## Markdown shortcuts

Markdown turns into blocks and styles as you type:

| You type                    | You get                                                                  |
| --------------------------- | ------------------------------------------------------------------------ |
| `#` to `######` and a space | Heading of levels 1 to 6                                                 |
| `>` and a space             | Quote                                                                    |
| `-` or `*` and a space      | Bulleted list                                                            |
| `1.` and a space            | Numbered list that starts from this number                               |
| `[ ]` or `[x]` and a space  | To-do list with the item empty or checked                                |
| ` ``` ` and a space         | Code block; the language goes right after the backticks, as in ` ```ts ` |
| `---`                       | Divider                                                                  |
| `**bold**`                  | **bold**                                                                 |
| `*italic*`                  | _italic_                                                                 |
| `` `code` ``                | `code`                                                                   |
| `~~strikethrough~~`         | ~~strikethrough~~                                                        |

Block markers work at the start of a line, and a style applies when you type the closing marker.
Backspace right after a replacement brings back the typed characters.

## Read only

Set `readonly` to show the document without editing: the text can still be selected and copied.
To show a finished document on a page, render it with [NuiContent](/en/editor/content), which
loads no editor code.

During server rendering, the editor outputs the document as plain content. It turns into an
editor once it mounts in the browser.

## Control from code

Take the `editor` object from a template ref to call the editor from your code:

```vue
<template>
  <NuiEditor ref="editor" v-model="document" label="Product description" />
</template>

<script setup lang="ts">
import { ref, useTemplateRef } from 'vue';
import { useHotkey } from '@numior/kit';
import { NuiEditor, type NuiEditorApi } from '@numior/kit/editor';
import { saveDescription } from './api';

const editor = useTemplateRef<{ editor: NuiEditorApi }>('editor');

const document = ref('<p>A soft armchair on a solid oak frame.</p>');

const save = () => {
  editor.value?.editor.flush();
  void saveDescription(document.value);
};

useHotkey('mod+s', save);
</script>
```

`flush()` writes the latest edits to the model at once, so the shortcut saves what is on the screen.
`focus()` puts the caret into the text, and `run()` applies a command from
`@numior/kit/editor-core`. `revealNode()` scrolls to a block by its id.

`isEditable()` tells whether the text can be edited now.

`coordsAt`, `posAt`, `contentBox` and `watchLayout` help you draw your own layer in the `overlay`
slot, such as the carets of co-authors.

<SignatureReference :names="['NuiEditorApi']" />

## Accessibility

The text area is a multiline text box named by `label` or `aria-label`. The formatting bar is one
tab stop. Alt+F10 moves the focus into it, the arrow keys walk its buttons, and Escape returns to
the text.

In the slash and @ menus the focus stays in the text, and screen readers announce the highlighted
option. They also hear the result of a file upload and the reason a file was refused.

A to-do item reads as a checkbox with the text of the item.

<KeyboardReference name="NuiEditor" />

On a Mac, press ⌘ in place of Ctrl.

## API

<ApiReference name="NuiEditor" />
