# Button

A button for actions on the page.

<Example name="button/Basic" />

## Installation

```ts
import { NuiButton } from '@numior/kit';
```

## Usage

Pick the look, the color and the size of the button.

<Configurator name="NuiButton" />

## Examples

### Loading

Turn on `loading` while a request is running.

<Example name="button/Loading" />

The button keeps its width and its focus, and presses do nothing until loading ends.

### Icon

Pass an icon name to `icon` or `iconEnd`.

<Example name="button/WithIcon" />

### Icon only

Name a button that has no text with `aria-label`.

<Example name="button/IconOnly" />

Inside a field, set `variant="plain"`: the button has no background, and its muted icon takes
the text color on hover.

### Round ends

Set `round`, and the icon from `icon` sits as far from the edge of the button as from its top.

<Example name="button/Round" />

### Button in text

Set `size="inline"`, and the button follows the size of the text around it.

<Example name="button/Inline" />

### Button as a link

Pass `href` or `to`; for a link inside a sentence use [Link](/en/components/link).

<Example name="button/Link" />

## Accessibility

The button is a native `<button>`, and with `href` or `to` a link, so the keyboard and screen
readers treat it as usual. While loading, it gets `aria-busy` and stays reachable with Tab.

<KeyboardReference name="NuiButton" />

## API

<ApiReference name="NuiButton" />
