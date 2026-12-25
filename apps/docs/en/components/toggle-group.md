# Toggle group

A row of buttons where one or several stay pressed.

<Example name="toggle-group/Basic" />

Describe the buttons in `items` or put `NuiButton` into the group, and `v-model` gets the value of the pressed one.

## Installation

```ts
import { NuiToggleGroup } from '@numior/kit';
```

## Usage

Change the style and the size of the group, stack the buttons in a column or leave only their
icons.

<Configurator name="NuiToggleGroup" />

## Examples

### Buttons in the slot

Put `NuiButton` with a `value` into the group when a button needs its own markup.

<Example name="toggle-group/Buttons" />

The group sets the look, the size and the pressed state of its buttons. A `NuiButton` without
`value` stays out of the group.

### Several pressed buttons

Add `multiple`.

<Example name="toggle-group/Multiple" />

The pressed values come to `v-model:values` as an array. The user can release every button, and with
`required` the last pressed one stays pressed.

## Behavior

When the buttons do not fit, the group scrolls with a swipe, the mouse wheel and the arrow buttons.
An arrow shows up only at the edge that hides buttons, and the pressed button is fully in view on
load.

While the group can still scroll in the direction of the wheel, the page does not scroll. A
vertical group does not scroll.

## Accessibility

| Mode            | Group        | Buttons                     |
| --------------- | ------------ | --------------------------- |
| One value       | `radiogroup` | `radio` with `aria-checked` |
| With `multiple` | `group`      | Buttons with `aria-pressed` |

Name the group in `label`. Tab stops only on the pressed button, or on the first one when none is
pressed. The arrow keys move between the others; in right-to-left text the left and right arrows
swap.

<KeyboardReference name="NuiToggleGroup" />

## API

<ApiReference name="NuiToggleGroup" />
