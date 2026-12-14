# Badge

A short label for a status or a count.

<Example name="badge/Basic" />

For a label the user can remove, use a [Chip](/en/components/chip).

## Installation

```ts
import { NuiBadge } from '@numior/kit';
```

## Usage

Change the color, the fill and the size.

<Configurator name="NuiBadge" />

## Examples

### Number

Pass a number in `count`.

<Example name="badge/Count" />

A number above `max` shows as the limit with a plus, "99+" by default.

### Dot

Add `dot` and name the dot in `label`.

<Example name="badge/Dot" />

### Badge on a button

Add `floating` to place the badge in the top corner of its parent.

<Example name="badge/Floating" />

A [Button](/en/components/button) needs nothing extra. Give a block of your own the `relative`
class, or the badge lands in the corner of the nearest positioned ancestor. In right-to-left text
the badge sits in the left corner.

## Accessibility

A screen reader reads the badge text or number together with the text around it. It names a dot
by its `label` and skips a dot without one.

## API

<ApiReference name="NuiBadge" />
