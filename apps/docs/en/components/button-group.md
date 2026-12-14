# Button group

Action buttons joined into one bar.

<Example name="button-group/Basic" />

Put `NuiButton` of any variant into the group. The group rounds only the outer corners and merges
neighboring borders into one.

## Installation

```ts
import { NuiButtonGroup } from '@numior/kit';
```

## Examples

### Button with a menu

Place the main action next to a button with an arrow.

<Example name="button-group/Split" />

The arrow needs a label in `aria-label` because it has no text.

### Column

Add `orientation="vertical"`.

<Example name="button-group/Vertical" />

The buttons stack, and the up and down arrows move along the group.

## Accessibility

The group gets the `toolbar` role and its name from `label`. Tab reaches only one button of the
group, and the arrows move to the others.

The arrows skip disabled buttons. Once the focus leaves the group, the next Tab into it lands on the
first enabled button.

<KeyboardReference name="NuiButtonGroup" />

## API

<ApiReference name="NuiButtonGroup" />
