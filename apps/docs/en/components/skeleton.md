# Skeleton

A placeholder that holds the place of content while it loads.

<Example name="skeleton/Basic" />

## Installation

```ts
import { NuiSkeleton } from '@numior/kit';
```

## Usage

Change the shape of the placeholder, the number of lines and the shimmer.

<Configurator name="NuiSkeleton" />

## Examples

### Loading card

Set `loading` on the card to put placeholders where the image, the title and the text go.

<Example name="card/Loading" />

## Accessibility

Mark the container with `aria-busy` while the content loads:

```vue
<section :aria-busy="loading">
```

Screen readers do not see the placeholders, and `aria-busy` tells them that the content is still
loading. `NuiCard` with `loading` sets `aria-busy` itself. To announce the loading out loud, show a
[Progress](/en/components/progress) with a label next to it.

With reduced motion turned on in the system, the shimmer stops.

## API

<ApiReference name="NuiSkeleton" />
