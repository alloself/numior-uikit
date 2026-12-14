# Tooltip

A short hint for a button or an icon.

<Example name="tooltip/Basic" />

Put the element into the `trigger` slot the same way as in a [Popover](/en/components/popover).

## Installation

```ts
import { NuiTooltip, vNuiTooltip } from '@numior/kit';
```

## Usage

Hover over the button and change the side of the tooltip, its offset and its delays.

<Configurator name="NuiTooltip" />

## Examples

### Directive for plain text

Put `v-nui-tooltip` on an element when the tooltip is one line of text.

<Example name="tooltip/Directive" />

The string in the value becomes the tooltip text, and the argument sets the side:
`v-nui-tooltip:bottom`. An empty string turns the tooltip off, while delays, Esc and
`aria-describedby` work the same as in the component.

For markup inside the tooltip, keys and selector targets, use `NuiTooltip`.

### Icon button label

Keep `aria-label` on the button: the tooltip becomes its description, not its name.

<Example name="tooltip/IconButton" />

### Keyboard shortcut

Put a [Kbd](/en/components/kbd) into the slot after the text.

<Example name="tooltip/Shortcut" />

The tooltip sets the keys in a row with the text, and the `sm` size and the `soft` variant take its text color. The
combination `mod+shift+c` reads ⇧ ⌘ C on a Mac and Ctrl Shift C on Windows. In a tooltip with
targets in `anchor`, the slot receives `target`: pick the combination of the element under the
pointer by it.

### Clipped text in full

Add a `when` function to `anchor`: the tooltip opens only over the targets it returns `true` for.

<Example name="tooltip/Clipped" />

## Accessibility

The tooltip follows WCAG 1.4.13:

- Esc hides it.
- The pointer can move onto the tooltip, and it stays open.
- It does not disappear on a timer, only when the pointer or the focus leaves.

A screen reader reads the tooltip as the description of the element through `aria-describedby`.
Touch screens do not show tooltips, so keep anything the user needs out of them.

<KeyboardReference name="NuiTooltip" />

## API

<ApiReference name="NuiTooltip" />
