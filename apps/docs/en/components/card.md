# Card

A frame around one thing on the screen, such as an order or a product.

<Example name="card/Basic" />

## Installation

```ts
import { NuiCard, NuiCardContent, NuiCardHeader, NuiCardTitle } from '@numior/kit';
```

## Usage

Change the look and the padding.

<Configurator name="NuiCard" />

## Anatomy

| Part                 | What it holds                                                             |
| -------------------- | ------------------------------------------------------------------------- |
| `NuiCard`            | The frame, the padding, the link or the button                            |
| `NuiCardHeader`      | The title and the description, buttons on the right in the `actions` slot |
| `NuiCardTitle`       | The title, an `<h3>` by default                                           |
| `NuiCardDescription` | A muted line under the title                                              |
| `NuiCardContent`     | The main text                                                             |
| `NuiCardFooter`      | Buttons at the bottom                                                     |
| `NuiCardMedia`       | An edge-to-edge image with a set aspect ratio                             |

## Examples

### Image

Put `NuiCardMedia` first and set its `aspect`.

<Example name="card/Media" />

### Card as a link

Pass `href` or `to`.

<Example name="card/Link" />

Buttons inside a link card work on their own and do not follow the link.

### Card as a button

Add `interactive` and listen to `click`.

<Example name="card/Interactive" />

The card emits `click` only for a click on the card itself: buttons and links inside it work on
their own.

### Loading

Add `loading`.

<Example name="card/Loading" />

Each placeholder takes the height of a text line, so the header keeps its height when the data
arrives.

### Header without parts

Pass `title` and `description`.

<Example name="card/Props" />

## Accessibility

A link card and a button card need a title, a `NuiCardTitle` or the `title` prop. A screen
reader names the link or the button by this title, not by the whole card text. The focus ring
goes around the whole card.

A card with `loading` gets `aria-busy`, which tells a screen reader that its content is still loading.

<KeyboardReference name="NuiCard" />

## API

<ApiReference
  :names="[
    'NuiCard',
    'NuiCardHeader',
    'NuiCardTitle',
    'NuiCardDescription',
    'NuiCardContent',
    'NuiCardFooter',
    'NuiCardMedia',
  ]"
/>
