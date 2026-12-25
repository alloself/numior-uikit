# Select

A field with a dropdown list of values.

<Example name="select/Basic" />

Pass the options to `options` as `{ value, label }` entries.

## Installation

```ts
import { NuiSelect } from '@numior/kit';
```

## Usage

Change the size, the side the list opens on and the states of the field.

<Configurator name="NuiSelect" />

To let users search the list, use a [Combobox](/en/components/combobox).

## Examples

### Option groups

Pass a `{ label, items }` entry.

<Example name="select/Groups" />

An option with `disabled` stays in the list, but it cannot be picked and the arrow keys skip it.

### Several values

Add `multiple`.

<Example name="select/Multiple" />

The values come to `v-model:values` as an array, and a click on an option keeps the list open. When
more than one is picked, the field shows how many.

### Chips instead of a count

Set `selection-view="chips"` to show every picked value as a chip instead of a number.

<Example name="select/Chips" />

These chips have no remove button: the field is a button, and a button cannot hold another one.
Unpick a value in the list or with the clear button.

### Object in the model

Pass `getKey`.

<Example name="select/Objects" />

The field finds the picked option by the key from `getKey`, such as the customer id. Without it the
key is the JSON of the object, and a copy with one changed field no longer matches its option.

### Tree selection

Add `children` to the options.

<Example name="select/Tree" />

The list opens with the branch of the picked value expanded, and with `multiple` the options get
checkboxes. Mark a branch `lazy` to load it on expand, and fill its `children` in the `load`
handler, as in a [Tree](/en/components/tree).

## Accessibility

The field is a button with the `combobox` role and opens a `listbox` with `option` items or a `tree`
with `treeitem` nodes. As with a native `<select>`, typing the first letters on the closed field
picks a matching option without opening the list. It works only in a flat list with a single value.

<KeyboardReference name="NuiSelect" />

## API

<ApiReference name="NuiSelect" />
