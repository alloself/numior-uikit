# Drawer

A panel that slides in from the edge of the screen over the page.

<Example name="drawer/Filters" />

For an app menu that stays on screen, use a [Sidebar](/en/components/sidebar).

## Installation

```ts
import { NuiDrawer } from '@numior/kit';
```

## Usage

Open the drawer and change its side, size and the ways to close it.

<Configurator name="NuiDrawer" />

## Examples

### Form in a drawer

Put the buttons into the `footer` slot.

<Example name="drawer/Form" />

The footer sits outside your `<form>`, so link the submit button to the form with the `form`
attribute. Enter in a field then saves the customer too.

### A drawer over a drawer

Open a second drawer from the first, and it lands on top.

<Example name="drawer/Stack" />

Here the second drawer is narrower, so the edge of the first shows under the dimming. The stack
has one dimming: the lower drawer hides its own backdrop. Escape and a click on the dimming close
only the top drawer, and focus goes back to the button that opened it.

### Full overlap

Give the second drawer the size of the first.

<Example name="drawer/Overlap" />

The second drawer covers the first completely, like a next step. Its Back button closes it, and
the first drawer shows again in the same state.

## Accessibility

The drawer is a [Dialog](/en/components/dialog) at the edge of the screen. The focus, Esc, the
screen reader announcements and the `close` event work the same way. The props are the same too,
except `side` and `size`, and a drawer has no `placement` or `bare`.

<KeyboardReference name="NuiDialog" />

## API

<ApiReference name="NuiDrawer" />
