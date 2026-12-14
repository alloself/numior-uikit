# Banner

A message inside the page content or at its edge.

<Example name="banner/Basic" />

For a short notice that appears over the page and goes away by itself, use a
[Toast](/en/components/toast).

## Installation

```ts
import { NuiBanner } from '@numior/kit';
```

## Usage

Change the tone, the look and the title of the message.

<Configurator name="NuiBanner" />

## Examples

### Closing and an action

Add `closable` and put the buttons into the `actions` slot.

<Example name="banner/Closable" />

To show a closed message again, set `v-model:open` back to `true`. Inside a `soft` banner, use
`solid` or `outline` buttons: a `soft` button of the same tone blends into the background.

### At the page edge

Set `placement="edge"` for a banner above the header of an app or a section.

<Example name="banner/Edge" />

Such a banner spans the full width, drops its rounding and side borders, and a line below separates
it from the page. Put it first in its container, above the header.

## Accessibility

An `error` banner gets `role="alert"`, so a screen reader announces it as soon as it appears. Other
banners get `role="status"`: a screen reader announces them once it finishes the current phrase.

A banner that was on the page since it loaded reads as regular page text. The icon of a banner is
hidden from screen readers.

## API

<ApiReference name="NuiBanner" />
