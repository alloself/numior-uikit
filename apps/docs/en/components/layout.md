# Layout

An app screen with a side menu, a top bar and the page content.

<Example name="layout/Basic" />

Put a [Sidebar](/en/components/sidebar) into the `sidebar` slot and a `NuiAppBar` into the
`header` slot. `v-model:open` holds whether the menu is expanded on a wide screen, and
`v-model:mobileOpen` whether it is open on a phone.

## Installation

```ts
import { NuiAppBar, NuiLayout } from '@numior/kit';
```

## Examples

### Full-width top bar

Set `header="full"`.

<Example name="layout/Full" />

Put a table of contents or other side content into the `end` slot, a column on the right. Add
`sticky` to keep the menu and that column in place while the page scrolls. Each of them scrolls on
its own.

## Behavior

- The `footer` slot adds a footer: under the menu and the content with `header="full"`, under the
  content only with `header="inset"`.
- On a phone the menu moves into a [Drawer](/en/components/drawer). `NuiSidebarTrigger` opens it,
  and picking an item closes it.
- The `mobileQuery` media query decides when the menu moves into the drawer. By default it matches a
  screen up to 48rem wide.
- Ctrl+B, or Cmd+B on a Mac, collapses and expands the menu unless the focus is in a text field.
- A top bar beside the menu starts on the `--spacing-layout-gutter` line of the content. Over a sidebar
  with `collapsible="icon"`, a full top bar centers its button in the icon column and starts the
  rest on the same line. Give your content the same gutter, for example with
  `px-layout-gutter`.

Until scripts load, the screen counts as wide, so the page from the server looks the same as the
first frame in the browser. On a phone the menu stays hidden until then.

## Accessibility

By default the content area is a `<main>` element and the top bar is a `<header>`. The menu
button tells a screen reader whether the menu is open.

The first element on the page is a "Skip to content" link. It shows up only when reached with Tab
and moves the focus past the menu to the content. Change its text in `skipLabel`, or remove it
with `:skip-link="false"` when the page has its own.

<KeyboardReference name="NuiLayout" />

## API

<ApiReference :names="['NuiLayout', 'NuiAppBar', 'NuiSkipLink']" />
