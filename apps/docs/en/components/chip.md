# Chip

A label for a picked value that the user can remove.

<Example name="chip/Basic" />

For a status or a count, use a [Badge](/en/components/badge).

## Installation

```ts
import { NuiChip } from '@numior/kit';
```

## Usage

Change the tone, the fill and the size of the chip, or add a remove button.

<Configurator name="NuiChip" />

## Examples

### Filter with a cross

Add `removable` and take the value out of your list in the `remove` handler.

<Example name="chip/Removable" />

### Icons and your own content

Add an icon before the text with `icon` or after it with `iconEnd`, and your own content with the `leading` and `trailing` slots.

<Example name="chip/Icons" />

## Accessibility

A screen reader reads every remove button as "Remove". Put the value into `removeLabel`, such as
"Remove the Boston filter", so the user can tell the buttons apart.

Tab reaches the remove button. Turn off `remove-tabbable` when chips sit in a field that removes
them with Backspace, as a [Combobox](/en/components/combobox) does.

## API

<ApiReference name="NuiChip" />
