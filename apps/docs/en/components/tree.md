# Tree

Nested data that opens level by level.

<Example name="tree/Basic" />

Pass the nodes in `items` and the nested ones in `children`. The selected node comes through
`v-model`, and the expanded ones through `v-model:expanded`.

## Installation

```ts
import { NuiTree } from '@numior/kit';
```

## Usage

Change the look, the row size and the selection on a tree of store categories.

<Configurator name="NuiTree" />

## Examples

### Row labels

Add `badge`, `shortcut` and `current` to a node.

<Example name="tree/Marks" />

A node with `current` is the one open right now, whatever the selection.

### Cascading selection

Add `checkable`.

<Example name="tree/Checkable" />

Checked values come through `v-model:values` in tree order. Checking a category checks everything
inside it, and a category with only some children checked shows as partly checked.

### Lazy loading

Mark a node with `lazy` and add its `children` when the tree emits `load`.

<Example name="tree/Lazy" />

Until the children arrive, the node shows a loading indicator. In a `checkable` tree, the children
of a checked node arrive checked.

### Load failure

Remove the node from `v-model:expanded` when its children fail to load.

<Example name="tree/LoadError" />

The loading indicator goes away, and the next expand emits `load` again. Tell the user what went
wrong, for example with a [Banner](/en/components/banner).

### Large trees

Add `virtual` and `height`.

<Example name="tree/Virtual" />

Only the rows in view stay in the DOM. The row height follows `size`, or `itemHeight` sets it in
pixels. Server rendering puts the first 20 rows into the HTML.

### Loading and an empty tree

Add `loading` while the nodes are on their way; a tree without nodes shows `emptyLabel`.

<Example name="tree/States" />

## Behavior

A click on the arrow or a double click on the row expands or collapses a node. A single click on the
row selects it. In a `checkable` tree a click on the row, Enter and Space check the node or clear
the check.

A node with `children: []` is a leaf and does not expand. Rows are never links: to open a page,
listen to the `select` event.

Rows stand 2 px apart, and the `divided` variant separates rows with a line and has no gap. The
`gap` prop sets the gap in pixels. A pointer in the gap belongs to the row below, so the highlight
never drops between rows.

## Accessibility

The whole tree is one Tab stop, and the arrows move between the nodes. The focus stays on the tree
while you scroll, even when the focused row goes out of view.

When the parent of the focused node collapses through `v-model:expanded`, the focus moves to the
nearest visible ancestor. When the node leaves `items`, the node that took its place gets the
focus, and the arrows continue from there.

A screen reader announces the level, the position and the state of a node. A lazy node enters
`v-model:expanded` at once, yet a screen reader announces it as collapsed until its children arrive.

While `loading`, the tree tells a screen reader that it is busy. An empty tree is a plain block
without a role or focus.

<KeyboardReference name="NuiTree" />

## API

<ApiReference name="NuiTree" />
