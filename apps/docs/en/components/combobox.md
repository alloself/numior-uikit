# Combobox

A field with a list that narrows as you type.

<Example name="combobox/Basic" />

Pass the options to `options`, as for a [Select](/en/components/select). The list keeps the
options whose label contains the typed text, in any letter case.

## Installation

```ts
import { NuiCombobox } from '@numior/kit';
```

## Usage

Change the size, the side the list opens on and the states of the field, then find a customer by
name.

<Configurator name="NuiCombobox" />

The search ignores case, Latin accents and the difference between the Russian «е» and «ё». Your
own function in `filter` gets the text in lower case only and compares on its own.

## Examples

### Several values

Add `multiple`.

<Example name="combobox/Multiple" />

The picked values show as chips in the field. Pass a function to `customValue` to turn typed text
into a new value when the user presses Enter and no option is highlighted.

### A count instead of chips

Set `selection-view="count"` to show how many values are picked instead of chips, so the field
does not grow with a long pick.

<Example name="combobox/Count" />

A single value shows by its label, and Backspace in this view only erases the typed text.

### Server search

Turn off the filter with `:filter="false"` and handle the `search` event.

<Example name="combobox/Async" />

Keep `loading` on while the request runs, and the list shows a loading indicator. Ignore answers
that arrive for an older query.

### More data in an option

Describe the row in the `option` slot.

<Example name="combobox/Option" />

## Accessibility

The focus stays in the field while the arrow keys move through the options, and a screen reader
reads the highlighted one. Tab skips the clear, list and chip remove buttons: Backspace in an empty
field removes the last chip.

<KeyboardReference name="NuiCombobox" />

## API

<ApiReference name="NuiCombobox" />
